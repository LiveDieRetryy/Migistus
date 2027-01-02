import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { normalizePrivacy, publicPrivacyAllows, sanitizeUserProfile } from '@/lib/profiles';
import { sanitizePublicUser } from '@/lib/userSanitizer';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const userId = Number(req.query.id);
  if (!Number.isInteger(userId)) return res.status(400).json({ error: 'Invalid profile' });
  const session = await getSessionFromRequest(req);
  const isOwner = session?.userId === userId;
  const user = await db.getUserById(userId);
  if (!user) return res.status(404).json({ error: 'Profile not found' });
  const profile = await db.getUserProfile(userId);
  const privacy = normalizePrivacy(profile?.privacy);
  const publicUser = sanitizePublicUser({
    ...user,
    bio: profile?.bio,
    avatar: profile?.avatar || user.avatar,
    banner: profile?.banner,
    badges: profile?.badges || [],
    titles: profile?.titles || [],
    links: profile?.links || [],
    interests: profile?.interests || [],
    location: profile?.location || { country: user.country },
    privacy,
    sectionOrder: profile?.section_order,
    hiddenSections: profile?.hidden_sections,
  });
  const visible = sanitizeUserProfile(publicUser, Boolean(session), isOwner);
  if (!visible) return res.status(404).json({ error: 'Profile is private' });
  if (!isOwner) delete visible.email;

  const activityVisible = isOwner || publicPrivacyAllows(privacy.activity, Boolean(session));
  const partiesVisible = isOwner || publicPrivacyAllows(privacy.parties, Boolean(session));
  const eventsVisible = isOwner || publicPrivacyAllows(privacy.events, Boolean(session));
  const [posts, reviews, collections, parties, events, contributions, stats] = await Promise.all([
    activityVisible
      ? sql`
          SELECT id, content, image_url, visibility, likes_count, comments_count, created_at
          FROM posts
          WHERE user_id = ${userId}
            AND (visibility = 'public' OR ${isOwner} OR (${Boolean(session)} AND visibility = 'followers'
              AND EXISTS (SELECT 1 FROM follows f WHERE f.follower_id = ${session?.userId || 0} AND f.following_id = ${userId})))
          ORDER BY created_at DESC
          LIMIT 30
        `
      : Promise.resolve({ rows: [] }),
    activityVisible
      ? sql`
          SELECT r.id, r.rating, r.title, r.content, r.created_at, p.id AS product_id, p.name AS product_name, p.slug AS product_slug, p.image AS product_image
          FROM product_reviews r
          JOIN products p ON p.id = r.product_id
          WHERE r.user_id = ${userId} AND r.status = 'published'
          ORDER BY r.created_at DESC
          LIMIT 30
        `
      : Promise.resolve({ rows: [] }),
    sql`
      SELECT
        c.*,
        COALESCE(json_agg(json_build_object(
          'itemId', ci.id,
          'productId', ci.product_id,
          'galleryItemId', ci.gallery_item_id,
          'sortOrder', ci.sort_order,
          'productName', p.name,
          'productSlug', p.slug,
          'productImage', p.image,
          'galleryUrl', g.url,
          'galleryCaption', g.caption
        ) ORDER BY ci.sort_order) FILTER (WHERE ci.id IS NOT NULL), '[]'::json) AS items
      FROM profile_collections c
      LEFT JOIN profile_collection_items ci ON ci.collection_id = c.id
      LEFT JOIN products p ON p.id = ci.product_id
      LEFT JOIN profile_gallery_items g ON g.id = ci.gallery_item_id
      WHERE c.owner_user_id = ${userId}
        AND (c.visibility = 'public' OR ${isOwner} OR (${Boolean(session)} AND c.visibility = 'members'))
      GROUP BY c.id
      ORDER BY c.created_at DESC
    `,
    partiesVisible
      ? sql`
          SELECT p.id, p.name, p.icon, p.category, p.visibility, pm.role, pm.joined_at
          FROM guild_party_members pm
          JOIN guild_parties p ON p.id = pm.party_id
          WHERE pm.user_id = ${userId} AND pm.status = 'active' AND p.archived_at IS NULL
          ORDER BY pm.joined_at DESC
        `
      : Promise.resolve({ rows: [] }),
    eventsVisible
      ? sql`
          SELECT e.id, e.title, e.event_type, e.starts_at, r.status
          FROM guild_event_rsvps r
          JOIN guild_events e ON e.id = r.event_id
          WHERE r.user_id = ${userId} AND r.status IN ('going', 'attended')
          ORDER BY e.starts_at DESC
          LIMIT 30
        `
      : Promise.resolve({ rows: [] }),
    activityVisible
      ? sql`
          SELECT contribution_type, points, source_type, source_id, metadata, created_at
          FROM guild_contributions
          WHERE user_id = ${userId}
          ORDER BY created_at DESC
          LIMIT 60
        `
      : Promise.resolve({ rows: [] }),
    sql`
      SELECT
        (SELECT COUNT(*) FROM posts WHERE user_id = ${userId} AND visibility = 'public')::int AS public_posts,
        (SELECT COUNT(*) FROM product_reviews WHERE user_id = ${userId} AND status = 'published')::int AS reviews,
        (SELECT COUNT(*) FROM guild_party_members WHERE user_id = ${userId} AND status = 'active')::int AS parties,
        (SELECT COUNT(*) FROM guild_event_rsvps WHERE user_id = ${userId} AND status IN ('going', 'attended'))::int AS events
    `,
  ]);

  return res.status(200).json({
    profile: visible,
    sections: {
      posts: posts.rows,
      reviews: reviews.rows,
      collections: collections.rows,
      parties: parties.rows,
      events: events.rows,
      contributions: contributions.rows,
    },
    stats: stats.rows[0] || {},
    privacy: {
      activity: activityVisible,
      parties: partiesVisible,
      events: eventsVisible,
    },
  });
}

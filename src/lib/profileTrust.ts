import { sql } from '@vercel/postgres';

export type ProfileRecommendation = {
  id: number;
  kind: 'member' | 'supplier' | 'party' | 'event';
  name: string;
  reason: string;
  score: number;
  metadata?: Record<string, unknown>;
};

export function safeProfileMediaUrl(value: unknown, type: 'image' | 'video' | 'link') {
  const text = String(value || '').trim();
  let url: URL;
  try {
    url = new URL(text);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  if (type === 'video') {
    const host = url.hostname.toLowerCase();
    if (!host.endsWith('youtube.com') && host !== 'youtu.be' && host !== 'vimeo.com' && !host.endsWith('.vimeo.com')) {
      return null;
    }
  }
  return url.toString();
}

export async function getProfileRecommendations(userId: number): Promise<ProfileRecommendation[]> {
  const [members, suppliers, parties, events] = await Promise.all([
    sql`
      SELECT
        u.id, u.username, u.avatar,
        COUNT(*)::int AS shared_interests
      FROM user_profiles me
      CROSS JOIN user_profiles up
      JOIN users u ON u.id = up.user_id
      JOIN LATERAL (
        SELECT 1
        FROM jsonb_array_elements_text(me.interests) mine
        JOIN jsonb_array_elements_text(up.interests) theirs
          ON LOWER(mine) = LOWER(theirs)
      ) shared ON true
      WHERE me.user_id = ${userId}
        AND up.user_id <> ${userId}
        AND COALESCE(up.privacy->>'search', 'true')::boolean = true
        AND COALESCE(up.privacy->>'profile', 'public') IN ('public', 'members')
        AND NOT EXISTS (
          SELECT 1 FROM follows f
          WHERE f.follower_id = ${userId} AND f.following_id = up.user_id
        )
      GROUP BY u.id, u.username, u.avatar
      ORDER BY shared_interests DESC
      LIMIT 8
    `,
    sql`
      SELECT
        sp.id, sp.company_name, sp.slug, sp.logo,
        COUNT(*)::int AS category_matches
      FROM user_profiles up
      JOIN users me ON me.id = ${userId}
      CROSS JOIN supplier_profiles sp
      JOIN LATERAL (
        SELECT 1
        FROM jsonb_array_elements_text(up.interests) interest
        JOIN jsonb_array_elements_text(sp.product_categories) category
          ON LOWER(interest) = LOWER(category)
      ) match ON true
      WHERE up.user_id = ${userId}
        AND sp.is_active = true AND sp.is_verified = true
        AND NOT EXISTS (
          SELECT 1 FROM supplier_follows sf
          WHERE sf.supplier_profile_id = sp.id AND sf.user_id = ${userId}
        )
      GROUP BY sp.id, sp.company_name, sp.slug, sp.logo
      ORDER BY category_matches DESC, sp.rating DESC
      LIMIT 8
    `,
    sql`
      SELECT gp.id, gp.name, gp.icon, gp.category, COUNT(pm.id)::int AS member_count
      FROM user_profiles up
      CROSS JOIN guild_parties gp
      LEFT JOIN guild_party_members pm ON pm.party_id = gp.id AND pm.status = 'active'
      WHERE up.user_id = ${userId}
        AND gp.archived_at IS NULL AND gp.visibility = 'public'
        AND (
          LOWER(gp.category) IN (
            SELECT LOWER(value) FROM jsonb_array_elements_text(up.interests) value
          )
          OR EXISTS (
            SELECT 1
            FROM jsonb_array_elements_text(up.interests) interest
            WHERE gp.name ILIKE '%' || interest || '%'
          )
        )
        AND NOT EXISTS (
          SELECT 1 FROM guild_party_members own
          WHERE own.party_id = gp.id AND own.user_id = ${userId}
        )
      GROUP BY gp.id, gp.name, gp.icon, gp.category
      ORDER BY member_count DESC
      LIMIT 8
    `,
    sql`
      SELECT
        e.id, e.title, e.event_type, e.starts_at,
        COUNT(r.id) FILTER (WHERE r.status IN ('going', 'attended'))::int AS attendee_count
      FROM guild_events e
      LEFT JOIN guild_event_rsvps r ON r.event_id = e.id
      WHERE e.status = 'published'
        AND e.starts_at > CURRENT_TIMESTAMP
        AND NOT EXISTS (
          SELECT 1 FROM guild_event_rsvps mine
          WHERE mine.event_id = e.id AND mine.user_id = ${userId}
        )
      GROUP BY e.id, e.title, e.event_type, e.starts_at
      ORDER BY e.starts_at
      LIMIT 8
    `,
  ]);

  return [
    ...members.rows.map((row) => ({
      id: Number(row.id),
      kind: 'member' as const,
      name: String(row.username),
      reason: `${row.shared_interests} shared ${Number(row.shared_interests) === 1 ? 'interest' : 'interests'}`,
      score: Number(row.shared_interests) * 20,
      metadata: { avatar: row.avatar },
    })),
    ...suppliers.rows.map((row) => ({
      id: Number(row.id),
      kind: 'supplier' as const,
      name: String(row.company_name),
      reason: `${row.category_matches} interests overlap with this supplier's products`,
      score: Number(row.category_matches) * 18,
      metadata: { slug: row.slug, logo: row.logo },
    })),
    ...parties.rows.map((row) => ({
      id: Number(row.id),
      kind: 'party' as const,
      name: String(row.name),
      reason: `Matches your interests · ${row.member_count} active members`,
      score: Number(row.member_count) + 10,
      metadata: { icon: row.icon, category: row.category },
    })),
    ...events.rows.map((row) => ({
      id: Number(row.id),
      kind: 'event' as const,
      name: String(row.title),
      reason: `${row.event_type} · starts ${new Date(row.starts_at).toLocaleDateString()}`,
      score: Number(row.attendee_count) + 5,
      metadata: { startsAt: row.starts_at },
    })),
  ].sort((a, b) => b.score - a.score);
}

export async function userOwnsProfileMedia(ownerType: 'user' | 'supplier', ownerId: number, userId: number) {
  if (ownerType === 'user') return ownerId === userId;
  const result = await sql`
    SELECT id FROM supplier_profiles WHERE id = ${ownerId} AND user_id = ${userId} LIMIT 1
  `;
  return Boolean(result.rows[0]);
}

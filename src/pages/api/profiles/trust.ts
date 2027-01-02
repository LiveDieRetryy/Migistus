import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';
import {
  getProfileRecommendations,
  safeProfileMediaUrl,
  userOwnsProfileMedia,
} from '@/lib/profileTrust';

const integer = (value: unknown) => Number.parseInt(String(value), 10);
const text = (value: unknown, max: number) => String(value || '').trim().slice(0, max);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  const action = String(req.query.action || '');
  if (!session && !['gallery', 'questions'].includes(action)) {
    return res.status(401).json({ error: 'Sign in to use profile trust tools' });
  }

  try {
    if (req.method === 'GET' && action === 'recommendations') {
      if (!session) return res.status(401).json({ error: 'Unauthorized' });
      return res.status(200).json({ recommendations: await getProfileRecommendations(session.userId) });
    }
    if (req.method === 'GET' && action === 'featured-options') {
      if (!session) return res.status(401).json({ error: 'Unauthorized' });
      const [posts, products, parties, reviews] = await Promise.all([
        sql`
          SELECT id, content, image_url
          FROM posts
          WHERE user_id = ${session.userId}
          ORDER BY created_at DESC
          LIMIT 30
        `,
        sql`
          SELECT DISTINCT p.id, p.name, p.slug, p.image
          FROM products p
          LEFT JOIN wishlist w ON w.product_id = p.id AND w.user_id = ${session.userId}
          LEFT JOIN order_items oi ON oi.product_id = p.id
          LEFT JOIN orders o ON o.id = oi.order_id AND o.user_id = ${session.userId}
          LEFT JOIN pledges pl ON pl.product_id = p.id AND pl.user_id = ${session.userId}
          WHERE w.id IS NOT NULL OR o.id IS NOT NULL OR pl.id IS NOT NULL
          ORDER BY p.name
          LIMIT 30
        `,
        sql`
          SELECT p.id, p.name, p.icon, p.category
          FROM guild_party_members pm
          JOIN guild_parties p ON p.id = pm.party_id
          WHERE pm.user_id = ${session.userId} AND pm.status = 'active' AND p.archived_at IS NULL
          ORDER BY p.name
          LIMIT 30
        `,
        sql`
          SELECT r.id, r.title, r.rating, p.name AS product_name
          FROM product_reviews r
          JOIN products p ON p.id = r.product_id
          WHERE r.user_id = ${session.userId} AND r.status = 'published'
          ORDER BY r.created_at DESC
          LIMIT 30
        `,
      ]);
      return res.status(200).json({
        posts: posts.rows,
        products: products.rows,
        parties: parties.rows,
        reviews: reviews.rows,
      });
    }

    if (req.method === 'GET' && action === 'gallery') {
      const ownerType = req.query.ownerType === 'supplier' ? 'supplier' : 'user';
      const ownerId = integer(req.query.ownerId);
      if (!Number.isInteger(ownerId)) return res.status(400).json({ error: 'Invalid gallery owner' });
      const owns = session ? await userOwnsProfileMedia(ownerType, ownerId, session.userId) : false;
      const result = await sql`
        SELECT *
        FROM profile_gallery_items
        WHERE owner_type = ${ownerType}
          AND owner_id = ${ownerId}
          AND (visibility = 'public' OR (${Boolean(session)} AND visibility = 'members') OR ${owns})
        ORDER BY sort_order, created_at DESC
      `;
      return res.status(200).json({ items: result.rows });
    }

    if (req.method === 'GET' && action === 'questions') {
      const supplierProfileId = integer(req.query.supplierId);
      if (!Number.isInteger(supplierProfileId)) return res.status(400).json({ error: 'Invalid supplier' });
      const result = await sql`
        SELECT q.*, u.username
        FROM supplier_questions q
        JOIN users u ON u.id = q.asked_by
        WHERE q.supplier_profile_id = ${supplierProfileId} AND q.is_public = true
        ORDER BY q.answered_at DESC NULLS LAST, q.asked_at DESC
        LIMIT 100
      `;
      return res.status(200).json({ questions: result.rows });
    }

    if (req.method === 'GET' && action === 'collections') {
      if (!session) return res.status(401).json({ error: 'Unauthorized' });
      const ownerId = integer(req.query.ownerId);
      const rows = await sql`
        SELECT
          c.*,
          COALESCE(json_agg(
            json_build_object(
              'itemId', ci.id,
              'productId', ci.product_id,
              'galleryItemId', ci.gallery_item_id,
              'sortOrder', ci.sort_order,
              'productName', p.name,
              'galleryCaption', g.caption,
              'galleryAltText', g.alt_text
            ) ORDER BY ci.sort_order
          ) FILTER (WHERE ci.id IS NOT NULL), '[]'::json) AS items
        FROM profile_collections c
        LEFT JOIN profile_collection_items ci ON ci.collection_id = c.id
        LEFT JOIN products p ON p.id = ci.product_id
        LEFT JOIN profile_gallery_items g ON g.id = ci.gallery_item_id
        WHERE c.owner_user_id = ${ownerId}
          AND (c.visibility IN ('public', 'members') OR c.owner_user_id = ${session.userId})
        GROUP BY c.id
        ORDER BY c.created_at DESC
      `;
      return res.status(200).json({ collections: rows.rows });
    }

    if (req.method !== 'POST') {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ error: 'Method not allowed' });
    }
    if (!session) return res.status(401).json({ error: 'Unauthorized' });
    if (isRateLimited(`profile-trust:${session.userId}:${getClientIp(req)}`, 100, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many profile actions. Please slow down.' });
    }
    const operation = text(req.body.operation, 40);

    if (operation === 'gallery-add') {
      const ownerType = req.body.ownerType === 'supplier' ? 'supplier' : 'user';
      const ownerId = ownerType === 'user' ? session.userId : integer(req.body.ownerId);
      if (!await userOwnsProfileMedia(ownerType, ownerId, session.userId)) {
        return res.status(403).json({ error: 'You cannot add media to this profile.' });
      }
      const itemType = req.body.itemType === 'video' ? 'video' : req.body.itemType === 'link' ? 'link' : 'image';
      const url = safeProfileMediaUrl(req.body.url, itemType);
      if (!url) return res.status(400).json({ error: itemType === 'video' ? 'Use a valid YouTube or Vimeo URL.' : 'Provide a valid HTTPS URL.' });
      const visibility = ['private', 'members', 'public'].includes(req.body.visibility) ? req.body.visibility : 'public';
      const altText = text(req.body.altText, 500);
      if (itemType === 'image' && !altText) return res.status(400).json({ error: 'Alt text is required for profile images.' });
      const item = await sql`
        INSERT INTO profile_gallery_items (owner_type, owner_id, item_type, url, caption, alt_text, sort_order, visibility)
        VALUES (
          ${ownerType}, ${ownerId}, ${itemType}, ${url}, ${text(req.body.caption, 1000)}, ${altText},
          ${integer(req.body.sortOrder) || 0}, ${visibility}
        )
        RETURNING *
      `;
      return res.status(201).json({ item: item.rows[0] });
    }

    if (operation === 'gallery-delete') {
      const itemId = integer(req.body.itemId);
      const item = await sql`SELECT * FROM profile_gallery_items WHERE id = ${itemId} LIMIT 1`;
      if (!item.rows[0] || !await userOwnsProfileMedia(item.rows[0].owner_type, Number(item.rows[0].owner_id), session.userId)) {
        return res.status(404).json({ error: 'Gallery item not found' });
      }
      await sql`DELETE FROM profile_gallery_items WHERE id = ${itemId}`;
      return res.status(200).json({ success: true });
    }

    if (operation === 'collection-create') {
      const title = text(req.body.title, 160);
      if (title.length < 3) return res.status(400).json({ error: 'Collection title is required' });
      const result = await sql`
        INSERT INTO profile_collections (owner_user_id, title, description, visibility)
        VALUES (
          ${session.userId}, ${title}, ${text(req.body.description, 2000)},
          ${['public', 'members', 'private'].includes(req.body.visibility) ? req.body.visibility : 'public'}
        )
        RETURNING *
      `;
      return res.status(201).json({ collection: result.rows[0] });
    }

    if (operation === 'collection-add') {
      const collectionId = integer(req.body.collectionId);
      const owned = await sql`SELECT id FROM profile_collections WHERE id = ${collectionId} AND owner_user_id = ${session.userId}`;
      if (!owned.rows[0]) return res.status(404).json({ error: 'Collection not found' });
      const productId = req.body.productId ? integer(req.body.productId) : null;
      const galleryItemId = req.body.galleryItemId ? integer(req.body.galleryItemId) : null;
      if (!productId && !galleryItemId) return res.status(400).json({ error: 'Choose a product or gallery item' });
      if (galleryItemId) {
        const gallery = await sql`SELECT owner_type, owner_id FROM profile_gallery_items WHERE id = ${galleryItemId}`;
        if (!gallery.rows[0] || !await userOwnsProfileMedia(gallery.rows[0].owner_type, Number(gallery.rows[0].owner_id), session.userId)) {
          return res.status(403).json({ error: 'Gallery item must belong to you' });
        }
      }
      await sql`
        INSERT INTO profile_collection_items (collection_id, product_id, gallery_item_id, sort_order)
        VALUES (${collectionId}, ${productId}, ${galleryItemId}, ${integer(req.body.sortOrder) || 0})
      `;
      return res.status(200).json({ success: true });
    }

    if (operation === 'collection-update') {
      const collectionId = integer(req.body.collectionId);
      const result = await sql`
        UPDATE profile_collections
        SET
          title = ${text(req.body.title, 160)},
          description = ${text(req.body.description, 2000)},
          visibility = ${['public', 'members', 'private'].includes(req.body.visibility) ? req.body.visibility : 'public'}
        WHERE id = ${collectionId} AND owner_user_id = ${session.userId}
        RETURNING *
      `;
      return result.rows[0]
        ? res.status(200).json({ collection: result.rows[0] })
        : res.status(404).json({ error: 'Collection not found' });
    }
    if (operation === 'collection-delete') {
      const result = await sql`
        DELETE FROM profile_collections
        WHERE id = ${integer(req.body.collectionId)} AND owner_user_id = ${session.userId}
        RETURNING id
      `;
      return result.rows[0]
        ? res.status(200).json({ success: true })
        : res.status(404).json({ error: 'Collection not found' });
    }
    if (operation === 'collection-item-delete') {
      const itemId = integer(req.body.itemId);
      const result = await sql`
        DELETE FROM profile_collection_items ci
        USING profile_collections c
        WHERE ci.id = ${itemId}
          AND ci.collection_id = c.id
          AND c.owner_user_id = ${session.userId}
        RETURNING ci.id
      `;
      return result.rows[0]
        ? res.status(200).json({ success: true })
        : res.status(404).json({ error: 'Collection item not found' });
    }
    if (operation === 'collection-reorder') {
      const collectionId = integer(req.body.collectionId);
      const owned = await sql`
        SELECT id FROM profile_collections
        WHERE id = ${collectionId} AND owner_user_id = ${session.userId}
      `;
      if (!owned.rows[0]) return res.status(404).json({ error: 'Collection not found' });
      const itemIds = Array.isArray(req.body.itemIds) ? req.body.itemIds.map(integer).filter(Number.isInteger) : [];
      for (let index = 0; index < itemIds.length; index += 1) {
        await sql`
          UPDATE profile_collection_items
          SET sort_order = ${index}
          WHERE id = ${itemIds[index]} AND collection_id = ${collectionId}
        `;
      }
      return res.status(200).json({ success: true });
    }

    if (operation === 'report') {
      const targetType = text(req.body.targetType, 30);
      const targetId = integer(req.body.targetId);
      const allowedTypes = ['user', 'supplier', 'gallery', 'post', 'party', 'event', 'proposal', 'supplier_question'];
      const allowedReasons = ['impersonation', 'harassment', 'spam', 'fraud', 'unsafe-link', 'misleading-content', 'privacy', 'other'];
      const reason = text(req.body.reason, 60);
      const description = text(req.body.description, 3000);
      if (!allowedTypes.includes(targetType) || !allowedReasons.includes(reason) || !Number.isInteger(targetId) || description.length < 10) {
        return res.status(400).json({ error: 'Provide a valid target, reason, and details.' });
      }
      const duplicate = await sql`
        SELECT id FROM profile_reports
        WHERE reporter_id = ${session.userId}
          AND target_type = ${targetType} AND target_id = ${targetId} AND reason = ${reason}
          AND status IN ('pending', 'investigating', 'appealed')
        LIMIT 1
      `;
      if (duplicate.rows[0]) return res.status(409).json({ error: 'You already reported this issue.' });
      const severity = reason === 'fraud' || reason === 'impersonation' ? 'high' : 'medium';
      const report = await sql`
        INSERT INTO profile_reports (
          reporter_id, target_type, target_id, reason, description, severity
        ) VALUES (
          ${session.userId}, ${targetType}, ${targetId}, ${reason}, ${description}, ${severity}
        )
        RETURNING *
      `;
      const staff = (await db.getAllUsers()).filter((user: any) => user.tier === 'Admin');
      for (const admin of staff) {
        await db.createNotification({
          userId: Number(admin.id),
          type: 'system_update',
          title: `New profile safety report: ${reason}`,
          message: `A ${targetType} item was reported for moderation review.`,
          actionUrl: '/kingdom/profile-trust',
          actionText: 'Review report',
          metadata: { profileReportId: report.rows[0].id, severity },
          priority: severity === 'high' ? 'high' : 'normal',
        });
      }
      return res.status(201).json({ report: report.rows[0] });
    }

    if (operation === 'appeal') {
      const reportId = integer(req.body.reportId);
      const reason = text(req.body.reason, 3000);
      const report = await sql`
        SELECT id FROM profile_reports
        WHERE id = ${reportId} AND (
          reporter_id = ${session.userId}
          OR target_id = ${session.userId} AND target_type = 'user'
        )
      `;
      if (!report.rows[0] || reason.length < 10) return res.status(400).json({ error: 'Appeal is unavailable or incomplete' });
      const appeal = await sql`
        INSERT INTO profile_report_appeals (report_id, submitted_by, reason)
        VALUES (${reportId}, ${session.userId}, ${reason})
        RETURNING *
      `;
      await sql`UPDATE profile_reports SET status = 'appealed' WHERE id = ${reportId}`;
      return res.status(201).json({ appeal: appeal.rows[0] });
    }

    if (operation === 'supplier-question') {
      const supplierProfileId = integer(req.body.supplierId);
      const question = text(req.body.question, 2000);
      if (!supplierProfileId || question.length < 10) return res.status(400).json({ error: 'Question must contain at least 10 characters.' });
      const supplier = await sql`
        SELECT id, user_id FROM supplier_profiles
        WHERE id = ${supplierProfileId} AND is_active = true AND is_verified = true
      `;
      if (!supplier.rows[0]) return res.status(404).json({ error: 'Supplier not found' });
      const purchased = await sql`
        SELECT 1
        FROM orders o
        JOIN order_items oi ON oi.order_id = o.id
        JOIN products p ON p.id = oi.product_id
        WHERE o.user_id = ${session.userId}
          AND p.supplier_id = ${supplier.rows[0].user_id}
          AND o.payment_status = 'paid'
        LIMIT 1
      `;
      const created = await sql`
        INSERT INTO supplier_questions (
          supplier_profile_id, asked_by, question, verified_purchase
        ) VALUES (
          ${supplierProfileId}, ${session.userId}, ${question}, ${Boolean(purchased.rows[0])}
        )
        RETURNING *
      `;
      await db.createNotification({
        userId: Number(supplier.rows[0].user_id),
        type: 'system_update',
        title: 'New supplier profile question',
        message: question.slice(0, 160),
        actionUrl: `/supplier/${supplier.rows[0].id}`,
        actionText: 'Answer question',
        metadata: { questionId: created.rows[0].id, verifiedPurchase: Boolean(purchased.rows[0]) },
        priority: 'normal',
      });
      return res.status(201).json({ question: created.rows[0] });
    }

    if (operation === 'supplier-answer') {
      const questionId = integer(req.body.questionId);
      const answer = text(req.body.answer, 4000);
      if (answer.length < 3) return res.status(400).json({ error: 'Answer is required' });
      const question = await sql`
        UPDATE supplier_questions q
        SET answer = ${answer}, answered_at = CURRENT_TIMESTAMP
        FROM supplier_profiles sp
        WHERE q.id = ${questionId}
          AND q.supplier_profile_id = sp.id
          AND sp.user_id = ${session.userId}
        RETURNING q.*
      `;
      if (!question.rows[0]) return res.status(404).json({ error: 'Question not found' });
      await db.createNotification({
        userId: Number(question.rows[0].asked_by),
        type: 'system_update',
        title: 'A supplier answered your question',
        message: answer.slice(0, 180),
        actionUrl: `/supplier/${question.rows[0].supplier_profile_id}`,
        actionText: 'Read answer',
        metadata: { questionId },
        priority: 'normal',
      });
      return res.status(200).json({ question: question.rows[0] });
    }

    if (operation === 'supplier-follow') {
      const supplierProfileId = integer(req.body.supplierId);
      const supplier = await sql`
        SELECT id, is_active, is_verified FROM supplier_profiles
        WHERE id = ${supplierProfileId} AND is_active = true AND is_verified = true
      `;
      if (!supplier.rows[0]) return res.status(404).json({ error: 'Supplier not found' });
      if (req.body.follow === false) {
        await sql`DELETE FROM supplier_follows WHERE supplier_profile_id = ${supplierProfileId} AND user_id = ${session.userId}`;
        return res.status(200).json({ following: false });
      }
      await sql`
        INSERT INTO supplier_follows (supplier_profile_id, user_id, notify_launches)
        VALUES (${supplierProfileId}, ${session.userId}, ${req.body.notifyLaunches !== false})
        ON CONFLICT (supplier_profile_id, user_id)
        DO UPDATE SET notify_launches = EXCLUDED.notify_launches
      `;
      return res.status(200).json({ following: true });
    }

    if (operation === 'favorite') {
      const favoriteType = text(req.body.favoriteType, 20);
      const favoriteId = integer(req.body.favoriteId);
      if (!['supplier', 'collection', 'profile'].includes(favoriteType) || !favoriteId) {
        return res.status(400).json({ error: 'Invalid favorite' });
      }
      if (req.body.remove) {
        await sql`DELETE FROM profile_favorites WHERE user_id = ${session.userId} AND favorite_type = ${favoriteType} AND favorite_id = ${favoriteId}`;
      } else {
        await sql`
          INSERT INTO profile_favorites (user_id, favorite_type, favorite_id)
          VALUES (${session.userId}, ${favoriteType}, ${favoriteId})
          ON CONFLICT DO NOTHING
        `;
      }
      return res.status(200).json({ success: true });
    }

    if (operation === 'share') {
      const profileType = req.body.profileType === 'supplier' ? 'supplier' : 'user';
      const profileId = integer(req.body.profileId);
      const referralCode = text(req.body.referralCode, 120) || null;
      const share = await sql`
        INSERT INTO profile_share_events (
          profile_type, profile_id, sharer_id, referral_code, source
        ) VALUES (
          ${profileType}, ${profileId}, ${session.userId}, ${referralCode}, ${text(req.body.source, 60) || 'copy'}
        )
        RETURNING id
      `;
      return res.status(201).json({ share: share.rows[0] });
    }

    return res.status(404).json({ error: 'Unknown profile trust action' });
  } catch (error) {
    console.error('Profile trust operation failed:', error);
    return res.status(500).json({ error: 'Unable to complete profile action' });
  }
}

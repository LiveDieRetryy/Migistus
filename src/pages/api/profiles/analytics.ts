import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { recordProfileAnalytics } from '@/lib/profiles';
import { getClientIp, isRateLimited } from '@/lib/rateLimit';

const allowedEvents = new Set(['product_clicks', 'follows', 'contact_clicks', 'event_clicks', 'shares']);

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  const type = req.method === 'GET' ? String(req.query.type || 'user') : String(req.body.type || 'user');
  if (type !== 'user' && type !== 'supplier') return res.status(400).json({ error: 'Invalid profile type' });
  if (req.method === 'POST') {
    if (isRateLimited(`profile-analytics:${session.userId}:${getClientIp(req)}`, 120, 60 * 60 * 1000)) {
      return res.status(429).json({ error: 'Too many profile events' });
    }
    const event = String(req.body.event);
    const profileId = Number(req.body.profileId);
    if (!allowedEvents.has(event) || !Number.isInteger(profileId)) {
      return res.status(400).json({ error: 'Invalid analytics event' });
    }
    const exists = type === 'supplier'
      ? await sql`SELECT id FROM supplier_profiles WHERE id = ${profileId} AND is_active = true`
      : await sql`SELECT id FROM users WHERE id = ${profileId} AND COALESCE(banned, false) = false`;
    if (!exists.rows[0]) return res.status(404).json({ error: 'Profile not found' });
    await recordProfileAnalytics(type, profileId, event as any);
    return res.status(202).json({ accepted: true });
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  let ownerId = session.userId;
  if (type === 'supplier') {
    const profile = await db.getSupplierProfileByUserId(session.userId);
    if (!profile) return res.status(404).json({ error: 'Supplier profile not found' });
    ownerId = Number(profile.id);
  }
  const rows = await sql`
    SELECT *
    FROM profile_analytics_daily
    WHERE profile_type = ${type}
      AND profile_id = ${ownerId}
      AND day >= CURRENT_DATE - INTERVAL '30 days'
    ORDER BY day DESC
  `;
  return res.status(200).json({
    days: rows.rows,
    totals: rows.rows.reduce((summary, row) => ({
      views: summary.views + Number(row.views || 0),
      product_clicks: summary.product_clicks + Number(row.product_clicks || 0),
      follows: summary.follows + Number(row.follows || 0),
      contact_clicks: summary.contact_clicks + Number(row.contact_clicks || 0),
      event_clicks: summary.event_clicks + Number(row.event_clicks || 0),
      shares: summary.shares + Number(row.shares || 0),
    }), { views: 0, product_clicks: 0, follows: 0, contact_clicks: 0, event_clicks: 0, shares: 0 }),
  });
}

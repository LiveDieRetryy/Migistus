import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSessionFromRequest(req);
  const search = String(req.query.search || '').trim().slice(0, 100).toLowerCase();
  const interest = String(req.query.interest || '').trim().slice(0, 60).toLowerCase();
  const type = req.query.type === 'supplier' ? 'supplier' : 'user';
  if (type === 'supplier') {
    const result = await sql.query(
      `SELECT
         sp.id, sp.user_id, sp.company_name, sp.slug, sp.logo, sp.description,
         sp.product_categories, sp.is_verified, sp.rating, sp.profile_completeness,
         sp.public_profile
       FROM supplier_profiles sp
       JOIN users u ON u.id = sp.user_id
       WHERE sp.is_active = true AND sp.is_verified = true
         AND ($1 = '' OR LOWER(sp.company_name) LIKE '%' || $1 || '%' OR LOWER(sp.description) LIKE '%' || $1 || '%')
         AND ($2 = '' OR EXISTS (
           SELECT 1 FROM jsonb_array_elements_text(sp.product_categories) category
           WHERE LOWER(category) = $2
         ))
       ORDER BY sp.profile_completeness DESC, sp.rating DESC, sp.updated_at DESC
       LIMIT 40`,
      [search, interest]
    );
    return res.status(200).json({ suppliers: result.rows });
  }
  const result = await sql.query(
    `SELECT
       u.id, u.username, u.avatar,
       up.bio, up.interests, up.privacy,
       COALESCE(SUM(gc.points), 0)::int AS guild_points
     FROM users u
     JOIN user_profiles up ON up.user_id = u.id
     LEFT JOIN guild_contributions gc ON gc.user_id = u.id
     WHERE COALESCE(u.banned, false) = false
       AND COALESCE(up.privacy->>'search', 'true')::boolean = true
       AND (
         COALESCE(up.privacy->>'profile', 'public') = 'public'
         OR ($3 AND COALESCE(up.privacy->>'profile', 'public') = 'members')
       )
       AND ($1 = '' OR LOWER(u.username) LIKE '%' || $1 || '%' OR LOWER(up.bio) LIKE '%' || $1 || '%')
       AND ($2 = '' OR EXISTS (
         SELECT 1 FROM jsonb_array_elements_text(up.interests) interest
         WHERE LOWER(interest) = $2
       ))
     GROUP BY u.id, u.username, u.avatar, up.bio, up.interests, up.privacy
     ORDER BY guild_points DESC, u.created_at DESC
     LIMIT 50`,
    [search, interest, Boolean(session)]
  );
  return res.status(200).json({ members: result.rows });
}

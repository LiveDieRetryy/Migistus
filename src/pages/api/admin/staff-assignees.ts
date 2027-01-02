import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await requireAdmin(req, res);
  if (!session) return;
  const result = await sql`
    SELECT u.id, u.username, u.email, COALESCE(sp.role, 'super_admin') AS role
    FROM users u
    LEFT JOIN staff_profiles sp ON sp.user_id = u.id
    WHERE u.tier = 'Admin'
      AND COALESCE(u.is_active, true) = true
      AND (sp.user_id IS NULL OR sp.active = true)
    ORDER BY u.username
  `;
  return res.status(200).json({ staff: result.rows });
}

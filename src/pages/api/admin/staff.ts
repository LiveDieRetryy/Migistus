import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isStaffRole } from '@/lib/staffRoles';
import { db } from '@/lib/db';
import { getClientIp } from '@/lib/rateLimit';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || session.staffRole !== 'super_admin' || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }

  if (req.method === 'GET') {
    const result = await sql`
      SELECT
        u.id, u.username, u.email, u.created_at, u.last_login,
        COALESCE(sp.role, 'super_admin') AS role,
        COALESCE(sp.active, true) AS active
      FROM users u
      LEFT JOIN staff_profiles sp ON sp.user_id = u.id
      WHERE u.tier = 'Admin'
      ORDER BY u.created_at
    `;
    return res.status(200).json({ staff: result.rows });
  }

  if (req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const userId = Number(req.body?.userId);
  const role = req.body?.role;
  const active = req.body?.active !== false;
  if (!Number.isInteger(userId) || !isStaffRole(role)) {
    return res.status(400).json({ error: 'Valid userId and role are required' });
  }
  if (userId === session.userId && (role !== 'super_admin' || !active)) {
    return res.status(409).json({ error: 'You cannot demote or deactivate your current Super Admin account' });
  }

  const target = await db.getUserById(userId);
  if (!target || target.tier !== 'Admin') {
    return res.status(404).json({ error: 'Admin staff account not found' });
  }

  if (role === 'super_admin' && active) {
    await sql`DELETE FROM staff_profiles WHERE user_id = ${userId}`;
  } else {
    await sql`
      INSERT INTO staff_profiles (user_id, role, active, created_by)
      VALUES (${userId}, ${role}, ${active}, ${session.userId})
      ON CONFLICT (user_id) DO UPDATE SET
        role = ${role},
        active = ${active},
        updated_at = CURRENT_TIMESTAMP
    `;
  }

  await db.logAdminAction({
    adminId: session.userId,
    action: 'staff_role_updated',
    targetType: 'staff',
    targetId: userId,
    details: { role, active },
    ipAddress: getClientIp(req),
    userAgent: String(req.headers['user-agent'] || ''),
  });
  await sql`
    UPDATE sessions
    SET revoked_at = COALESCE(revoked_at, CURRENT_TIMESTAMP)
    WHERE user_id = ${userId}
      AND revoked_at IS NULL
  `;

  return res.status(200).json({ success: true });
}

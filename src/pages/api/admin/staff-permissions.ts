import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { defaultPermissionsForRole } from '@/lib/staffRoles';

const TASKS = [
  ['users.read', 'Read user context'],
  ['users.write', 'Manage and enforce users'],
  ['support.manage', 'Support queue'],
  ['moderation.manage', 'Moderation and reports'],
  ['suppliers.manage', 'Supplier review and documents'],
  ['products.manage', 'Products and lifecycle'],
  ['finance.manage', 'Refunds and payouts'],
  ['marketing.manage', 'Marketing and campaigns'],
  ['operations.read', 'Operations queue'],
  ['analytics.read', 'Analytics'],
  ['system.manage', 'System controls'],
  ['security.manage', 'Security and recovery'],
] as const;

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  if (!session || session.tier !== 'Admin' || !isMasterAdminEmail(session.email)) {
    return res.status(403).json({ error: 'Master Admin access required' });
  }

  if (req.method === 'GET') {
    const overrides = await sql`
      SELECT user_id, permission, allowed, updated_at
      FROM staff_permission_overrides
      ORDER BY user_id, permission
    `;
    return res.status(200).json({
      tasks: TASKS,
      defaults: Object.fromEntries(
        ['support', 'supplier_reviewer', 'operations', 'finance', 'marketing'].map((role) => [
          role,
          defaultPermissionsForRole(role as any),
        ])
      ),
      overrides: overrides.rows,
    });
  }

  if (req.method === 'POST') {
    const userId = Number(req.body?.userId);
    const permission = String(req.body?.permission || '');
    const allowed = req.body?.allowed;
    const useDefault = req.body?.useDefault === true;
    if (!Number.isInteger(userId) || !TASKS.some(([task]) => task === permission)) {
      return res.status(400).json({ error: 'Valid user and task are required' });
    }
    if (useDefault) {
      await sql`
        DELETE FROM staff_permission_overrides
        WHERE user_id = ${userId} AND permission = ${permission}
      `;
      await sql`UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ${userId} AND revoked_at IS NULL`;
      return res.status(200).json({ success: true });
    }
    if (typeof allowed !== 'boolean') {
      return res.status(400).json({ error: 'allowed must be a boolean' });
    }
    await sql`
      INSERT INTO staff_permission_overrides (user_id, permission, allowed, granted_by)
      VALUES (${userId}, ${permission}, ${allowed}, ${session.userId})
      ON CONFLICT (user_id, permission) DO UPDATE SET
        allowed = ${allowed},
        granted_by = ${session.userId},
        updated_at = CURRENT_TIMESTAMP
    `;
    await sql`UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ${userId} AND revoked_at IS NULL`;
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { STAFF_PERMISSION_TASKS, defaultPermissionsForRole, isStaffRole } from '@/lib/staffRoles';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }

  if (req.method === 'GET') {
    const stored = await sql`
      SELECT role, permission, allowed
      FROM staff_role_permissions
      ORDER BY role, permission
    `;
    const roles = ['support', 'supplier_reviewer', 'operations', 'finance', 'marketing'];
    const permissions = Object.fromEntries(roles.map((role) => {
      const defaults = defaultPermissionsForRole(role as any);
      const roleRows = stored.rows.filter((row) => row.role === role);
      const values = Object.fromEntries(STAFF_PERMISSION_TASKS.map(([permission]) => {
        const storedValue = roleRows.find((row) => row.permission === permission);
        return [permission, storedValue ? storedValue.allowed === true : defaults.includes(permission)];
      }));
      return [role, values];
    }));
    return res.status(200).json({ tasks: STAFF_PERMISSION_TASKS, permissions });
  }

  if (req.method === 'PUT') {
    const role = req.body?.role;
    if (!isStaffRole(role) || role === 'super_admin') {
      return res.status(400).json({ error: 'Editable staff role is required' });
    }
    const permissions = req.body?.permissions;
    if (!permissions || typeof permissions !== 'object') {
      return res.status(400).json({ error: 'Permission settings are required' });
    }

    for (const [permission] of STAFF_PERMISSION_TASKS) {
      const allowed = permissions[permission] === true;
      await sql`
        INSERT INTO staff_role_permissions (role, permission, allowed, updated_by)
        VALUES (${role}, ${permission}, ${allowed}, ${session.userId})
        ON CONFLICT (role, permission) DO UPDATE SET
          allowed = ${allowed},
          updated_by = ${session.userId},
          updated_at = CURRENT_TIMESTAMP
      `;
    }
    await sql`
      UPDATE sessions
      SET revoked_at = CURRENT_TIMESTAMP
      WHERE revoked_at IS NULL
        AND user_id IN (
          SELECT user_id FROM staff_profiles WHERE role = ${role}
        )
    `;
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'PUT']);
  return res.status(405).json({ error: 'Method not allowed' });
}

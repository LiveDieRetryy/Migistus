import { sql } from '@vercel/postgres';

export async function getStaffHierarchy() {
  const result = await sql`
    SELECT
      u.id, u.username, u.email, u.created_at, u.last_login,
      COALESCE(sp.role, 'super_admin') AS role,
      COALESCE(sp.active, true) AS active,
      sp.supervisor_id,
      sp.title,
      sp.provisional,
      sp.invited_at,
      sp.activated_at
    FROM users u
    LEFT JOIN staff_profiles sp ON sp.user_id = u.id
    WHERE u.tier = 'Admin'
    ORDER BY sp.supervisor_id NULLS FIRST, u.created_at
  `;
  return result.rows;
}

export async function assertValidSupervisor(userId: number, supervisorId: number | null) {
  if (supervisorId === null) return;
  if (userId === supervisorId) throw new Error('A staff member cannot report to themselves');

  let cursor: number | null = supervisorId;
  for (let depth = 0; cursor !== null && depth < 25; depth++) {
    const result: { rows: any[] } = await sql`
      SELECT role, supervisor_id, active
      FROM staff_profiles
      WHERE user_id = ${cursor}
      LIMIT 1
    `;
    const supervisor: any = result.rows[0];
    if (cursor === userId) {
      throw new Error('Supervisor assignment would create a chain-of-command cycle');
    }
    if (supervisor?.active === false) {
      throw new Error('Supervisor must be an active staff member');
    }
    cursor = supervisor?.supervisor_id ? Number(supervisor.supervisor_id) : null;
  }

  const target = await sql`
    SELECT id FROM users
    WHERE id = ${supervisorId} AND tier = 'Admin'
    LIMIT 1
  `;
  if (!target.rows[0]) throw new Error('Supervisor must be an Admin staff account');
}

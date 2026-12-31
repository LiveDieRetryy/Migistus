import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { assertSafePublicUrl, emailTemplates, sendEmail } from '@/lib/email';
import { getClientIp } from '@/lib/rateLimit';
import { isStaffRole } from '@/lib/staffRoles';
import { assertValidSupervisor, getStaffHierarchy } from '@/lib/staffHierarchy';
import { createStaffAccount } from '@/lib/staffInvitations';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }

  if (req.method === 'GET') {
    return res.status(200).json({ staff: await getStaffHierarchy() });
  }

  if (req.method === 'POST') {
    const role = req.body?.role;
    const supervisorId = req.body?.supervisorId === null || req.body?.supervisorId === ''
      ? null
      : Number(req.body?.supervisorId);
    if (!isStaffRole(role) || role === 'super_admin') {
      return res.status(400).json({ error: 'A staff role is required' });
    }
    if (supervisorId !== null && !Number.isInteger(supervisorId)) {
      return res.status(400).json({ error: 'Supervisor must be a valid staff account' });
    }
    try {
      if (supervisorId !== null) await assertValidSupervisor(0, supervisorId);
      const { user, temporaryPassword } = await createStaffAccount({
        email: String(req.body?.email || ''),
        username: String(req.body?.username || ''),
        firstName: String(req.body?.firstName || ''),
        lastName: String(req.body?.lastName || ''),
        role,
        supervisorId,
        title: String(req.body?.title || ''),
        invitedBy: session.userId,
      });
      const loginUrl = assertSafePublicUrl(
        `${process.env.KINGDOM_APP_URL || 'https://kingdom.migistus.com'}/admin-login`
      );
      const template = emailTemplates.staffInvitation(
        user.username,
        user.email,
        temporaryPassword,
        loginUrl
      );
      const sent = await sendEmail({
        to: user.email,
        subject: template.subject,
        text: template.text,
        html: template.html,
      });
      await sql`
        INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details, ip_address, user_agent)
        VALUES (
          ${session.userId},
          'staff_account_created',
          'staff',
          ${user.id},
          ${JSON.stringify({ role, supervisorId, emailSent: sent })},
          ${getClientIp(req)},
          ${String(req.headers['user-agent'] || '')}
        )
      `;
      return res.status(201).json({
        success: true,
        staff: {
          id: user.id,
          username: user.username,
          email: user.email,
          role,
          provisional: true,
        },
        emailSent: sent,
        temporaryPassword: sent ? undefined : temporaryPassword,
      });
    } catch (error) {
      return res.status(400).json({ error: error instanceof Error ? error.message : 'Failed to create staff account' });
    }
  }

  if (req.method === 'DELETE') {
    const userId = Number(req.body?.userId);
    if (!Number.isInteger(userId) || userId === session.userId) {
      return res.status(400).json({ error: 'A different staff account is required' });
    }
    const staff = await sql`
      SELECT u.id, u.email, u.username
      FROM users u
      WHERE u.id = ${userId} AND u.tier = 'Admin'
      LIMIT 1
    `;
    if (!staff.rows[0]) return res.status(404).json({ error: 'Staff account not found' });
    await sql`UPDATE sessions SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ${userId} AND revoked_at IS NULL`;
    await sql`UPDATE admin_trusted_devices SET revoked_at = CURRENT_TIMESTAMP WHERE user_id = ${userId} AND revoked_at IS NULL`;
    await sql`
      UPDATE admin_mfa_challenges
      SET used_at = CURRENT_TIMESTAMP
      WHERE user_id = ${userId} AND used_at IS NULL
    `;
    await sql`
      DELETE FROM password_reset_tokens
      WHERE email = ${staff.rows[0].email}
    `;
    await sql`
      INSERT INTO staff_profiles (user_id, role, active, created_by)
      SELECT u.id, 'support', false, ${session.userId}
      FROM users u
      WHERE u.id = ${userId}
      ON CONFLICT (user_id) DO UPDATE SET
        active = false,
        updated_at = CURRENT_TIMESTAMP
    `;
    await sql`
      UPDATE staff_profiles
      SET supervisor_id = NULL
      WHERE supervisor_id = ${userId}
    `;
    await sql`UPDATE users SET is_active = false, password_reset_required = true WHERE id = ${userId}`;
    await sql`
      INSERT INTO admin_audit_logs (admin_id, action, target_type, target_id, details, ip_address, user_agent)
      VALUES (
        ${session.userId},
        'staff_account_removed',
        'staff',
        ${userId},
        ${JSON.stringify({ email: staff.rows[0].email })},
        ${getClientIp(req)},
        ${String(req.headers['user-agent'] || '')}
      )
    `;
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
  return res.status(405).json({ error: 'Method not allowed' });
}

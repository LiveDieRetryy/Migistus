import type { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { sql } from '@vercel/postgres';
import { clearSessionCookie, getSetupSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';
import { BCRYPT_COST, validateNewPassword } from '@/lib/passwords';
import { revokeTrustedAdminDevices } from '@/lib/trustedDevices';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSetupSessionFromRequest(req);
  if (!session || session.tier !== 'Admin') {
    return res.status(401).json({ error: 'Admin authentication required' });
  }

  const user = await db.getUserById(session.userId);
  if (!user?.password_reset_required) {
    return res.status(409).json({ error: 'This account has already completed first-login setup' });
  }
  const passwordError = validateNewPassword(req.body?.newPassword);
  if (passwordError) return res.status(400).json({ error: passwordError });
  if (req.body?.newPassword !== req.body?.confirmPassword) {
    return res.status(400).json({ error: 'Passwords do not match' });
  }
  const username = String(req.body?.username || user.username).trim();
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(username)) {
    return res.status(400).json({ error: 'Username must be 3-40 characters using letters, numbers, underscores, or hyphens' });
  }
  const existing = await db.getUserByUsername(username);
  if (existing && Number(existing.id) !== Number(user.id)) {
    return res.status(409).json({ error: 'Username is already in use' });
  }

  const passwordHash = await bcrypt.hash(req.body.newPassword, BCRYPT_COST);
  await db.updateUser(session.userId, {
    username,
    firstName: String(req.body?.firstName || ''),
    lastName: String(req.body?.lastName || ''),
    passwordHash,
    passwordResetRequired: false,
    authVersionIncrement: true,
  });
  await sql`
    UPDATE staff_profiles
    SET provisional = false, activated_at = CURRENT_TIMESTAMP
    WHERE user_id = ${session.userId}
  `;
  await sql`
    UPDATE staff_invitations
    SET used_at = CURRENT_TIMESTAMP
    WHERE user_id = ${session.userId}
      AND used_at IS NULL
  `;
  await sql`
    UPDATE admin_mfa_challenges
    SET used_at = CURRENT_TIMESTAMP
    WHERE user_id = ${session.userId}
      AND used_at IS NULL
  `;
  await db.deleteUserSessions(session.userId);
  await revokeTrustedAdminDevices(session.userId);
  clearSessionCookie(res);
  return res.status(200).json({ success: true });
}

import { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { requireAdmin } from '@/lib/session';
import { db } from '@/lib/db';
import { BCRYPT_COST, validateNewPassword } from '@/lib/passwords';
import { revokeTrustedAdminDevices } from '@/lib/trustedDevices';
import { sql } from '@vercel/postgres';
import { requireStaffApproval } from '@/lib/staffApprovals';

async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Require authentication
  const session = await requireAdmin(req, res);
  if (!session) {
    return; // requireAuth already sent the 401 response
  }
  
  const { userId, newPassword } = req.body;

  if (!userId || !newPassword) {
    return res.status(400).json({ error: 'User ID and new password are required' });
  }

  const passwordError = validateNewPassword(newPassword);
  if (passwordError) {
    return res.status(400).json({ error: passwordError });
  }

  try {
    const user = await db.getUserById(userId);

    if (!user) {
      return res.status(404).json({ error: 'User not found' });
    }
    if (!await requireStaffApproval(
      req,
      res,
      session,
      'staff_password_reset',
      'user',
      Number(userId),
      { target: user.email }
    )) return;

    // Hash the new password
    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_COST);

    // Update the user's password
    await db.updateUser(userId, {
      passwordHash: hashedPassword,
      passwordResetRequired: false,
      authVersionIncrement: true,
    });
    await db.deleteUserSessions(Number(userId));
    if (user.tier === 'Admin') {
      await revokeTrustedAdminDevices(Number(userId));
      await sql`UPDATE admin_mfa_challenges SET used_at = CURRENT_TIMESTAMP WHERE user_id = ${Number(userId)} AND used_at IS NULL`;
    }
    await db.queueEmail({
      recipientEmail: user.email,
      recipientName: user.username,
      subject: 'MIGISTUS password reset by staff',
      textContent: 'MIGISTUS staff reset your password. All existing sessions were signed out. Contact support immediately if you did not request this action.',
      htmlContent: '<p>MIGISTUS staff reset your password.</p><p>All existing sessions were signed out. Contact support immediately if you did not request this action.</p>',
      priority: 'high',
    });

    console.log(`✅ Admin reset password for user ${userId} (${user.username})`);

    return res.status(200).json({ 
      success: true,
      message: 'Password reset successfully',
      username: user.username
    });

  } catch (error) {
    console.error('Error resetting password:', error);
    return res.status(500).json({ error: 'Failed to reset password' });
  }
}

export default handler;

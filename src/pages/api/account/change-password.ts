import { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { clearSessionCookie, requireAuth } from '@/lib/session';
import { db } from '@/lib/db';
import { BCRYPT_COST, validateNewPassword } from '@/lib/passwords';
import { revokeTrustedAdminDevices } from '@/lib/trustedDevices';
import { sql } from '@vercel/postgres';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  // Require authentication
  const session = await requireAuth(req, res);
  if (!session) {
    return; // requireAuth already sent the 401 response
  }

  const { currentPassword, newPassword } = req.body;

  // Validation
  if (!currentPassword || !newPassword) {
    return res.status(400).json({ 
      success: false,
      error: 'Current password and new password are required' 
    });
  }

  const passwordError = validateNewPassword(newPassword);
  if (passwordError) {
    return res.status(400).json({ 
      success: false,
      error: passwordError
    });
  }

  try {
    const user = await db.getUserById(session.userId);

    if (!user) {
      return res.status(404).json({ 
        success: false,
        error: 'User not found' 
      });
    }

    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isValidPassword) {
      return res.status(401).json({ 
        success: false,
        error: 'Current password is incorrect' 
      });
    }

    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_COST);

    // Update user password
    await db.updateUser(session.userId, {
      passwordHash: hashedPassword,
      passwordResetRequired: false,
      authVersionIncrement: true,
    });
    await db.deleteUserSessions(session.userId);
    if (session.tier === 'Admin') {
      await revokeTrustedAdminDevices(session.userId);
      await sql`UPDATE admin_mfa_challenges SET used_at = CURRENT_TIMESTAMP WHERE user_id = ${session.userId} AND used_at IS NULL`;
    }
    clearSessionCookie(res);
    await db.queueEmail({
      recipientEmail: user.email,
      recipientName: user.username,
      subject: 'Your MIGISTUS password was changed',
      textContent: 'Your MIGISTUS password was changed successfully. All existing sessions were signed out. If this was not you, reset your password immediately and contact support.',
      htmlContent: '<p>Your MIGISTUS password was changed successfully.</p><p>All existing sessions were signed out. If this was not you, reset your password immediately and contact support.</p>',
      priority: 'high',
    });

    console.log(`✅ Password changed successfully for user ${session.userId}`);

    return res.status(200).json({ 
      success: true,
      message: 'Password changed successfully. Please sign in again.'
    });

  } catch (error) {
    console.error('Password change error:', error);
    return res.status(500).json({ 
      success: false,
      error: 'Failed to change password. Please try again.' 
    });
  }
}

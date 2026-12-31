import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { sendEmail, emailTemplates } from "@/lib/email";
import { db } from "@/lib/db";
import { generateResetToken, hashResetToken } from "@/lib/security";
import { BCRYPT_COST, validateNewPassword } from "@/lib/passwords";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { isMasterAdminEmail } from "@/lib/adminEmail";
import { APP_URL, assertSafePublicUrl } from "@/lib/email";
import { revokeTrustedAdminDevices } from "@/lib/trustedDevices";
import { sql } from '@vercel/postgres';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  
  const { email, token, newPassword, accountType } = req.body;
  const resetRateKey = `password-reset:${getClientIp(req)}:${String(email || token).toLowerCase()}`;
  if (isRateLimited(resetRateKey, email ? 3 : 10, 15 * 60 * 1000)) {
    return res.status(429).json({ error: "Too many password reset attempts. Please try again later." });
  }
  
  // Handle two different flows:
  // 1. Request reset (only email provided)
  // 2. Complete reset (token + newPassword provided)
  if (!email && (!token || !newPassword)) {
    return res.status(400).json({ error: "Missing required fields" });
  }
  
  if (email && !token && !newPassword) {
    // Request reset flow - send email
    const user = await db.getUserByEmailOrUsername(email);
    
    if (!user) {
      // Don't reveal if user exists - security best practice
      return res.status(200).json({ 
        success: true, 
        message: "If an account with that email exists, a password reset link has been sent." 
      });
    }
    const requestedAccountType = accountType === 'admin'
      ? 'Admin'
      : accountType === 'supplier'
        ? 'Supplier'
        : 'member';
    const matchesType = requestedAccountType === 'member'
      ? user.tier !== 'Admin' && user.tier !== 'Supplier'
      : user.tier === requestedAccountType;
    if (!matchesType) {
      return res.status(200).json({
        success: true,
        message: "If an account with that email exists, a password reset link has been sent.",
      });
    }
    if (user.tier === 'Admin' && !isMasterAdminEmail(user.email)) {
      return res.status(200).json({
        success: true,
        message: "If an account with that email exists, a password reset link has been sent.",
      });
    }
    
    // Generate reset token
    const resetToken = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    
    // Save reset token in database
    await db.createPasswordResetToken(email, hashResetToken(resetToken), expiresAt);
    
    // Send reset email
    try {
      const resetAccountType = accountType === 'admin' || user.tier === 'Admin' ? 'admin' : '';
      const resetPath = `/reset-password?token=${encodeURIComponent(resetToken)}${resetAccountType ? '&accountType=admin' : ''}`;
      const resetBaseUrl = resetAccountType && process.env.KINGDOM_APP_URL
        ? process.env.KINGDOM_APP_URL
        : APP_URL;
      const resetUrl = assertSafePublicUrl(new URL(resetPath, resetBaseUrl).toString());
      const template = emailTemplates.passwordReset(user.username, resetUrl, 60);
      
      await sendEmail({
        to: user.email,
        subject: template.subject,
        text: template.text,
        html: template.html,
      });
      
      console.log("✅ Password reset email sent to:", user.email);
    } catch (emailError) {
      console.error("❌ Failed to send reset email:", emailError);
      return res.status(500).json({ error: "Failed to send reset email" });
    }
    
    return res.status(200).json({ 
      success: true, 
      message: "If an account with that email exists, a password reset link has been sent." 
    });
  }
  
  if (token && newPassword) {
    const passwordError = validateNewPassword(newPassword);
    if (passwordError) {
      return res.status(400).json({ error: passwordError });
    }

    // Complete reset flow - verify token and update password
    const tokenHash = hashResetToken(token);
    const tokenData = await db.getPasswordResetToken(tokenHash);
    
    if (!tokenData) {
      return res.status(400).json({ error: "Invalid or expired reset token" });
    }
    
    // Find user and update password
    const user = await db.getUserByEmailOrUsername(tokenData.email);
    
    if (!user) {
      return res.status(404).json({ error: "User not found" });
    }
    
    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_COST);
    await db.updateUser(user.id, {
      passwordHash: hashedPassword,
      passwordResetRequired: false,
      authVersionIncrement: true,
    });
    await db.deleteUserSessions(user.id);
    if (user.tier === 'Admin') {
      await revokeTrustedAdminDevices(user.id);
      await sql`UPDATE admin_mfa_challenges SET used_at = CURRENT_TIMESTAMP WHERE user_id = ${user.id} AND used_at IS NULL`;
    }
    try {
      await db.queueEmail({
        recipientEmail: user.email,
        recipientName: user.username,
        subject: 'Your MIGISTUS password was reset',
        textContent: 'Your MIGISTUS password was reset successfully. All existing sessions were signed out. If this was not you, contact support immediately.',
        htmlContent: '<p>Your MIGISTUS password was reset successfully.</p><p>All existing sessions were signed out. If this was not you, contact support immediately.</p>',
        priority: 'high',
      });
    } catch (emailError) {
      console.error('Password reset succeeded but confirmation email failed:', emailError);
    }
    
    // Mark token as used
    await db.markPasswordResetTokenUsed(tokenHash);
    
    return res.status(200).json({ 
      success: true, 
      message: "Password updated successfully" 
    });
  }
  
  return res.status(400).json({ error: "Invalid request" });
  } catch (error) {
    console.error('Password reset API failed:', error);
    return res.status(500).json({ error: 'Unable to process password reset' });
  }
}

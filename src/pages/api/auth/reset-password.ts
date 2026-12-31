import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { sendEmail, emailTemplates } from "@/lib/email";
import { db } from "@/lib/db";
import { generateResetToken, hashResetToken } from "@/lib/security";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  
  const { email, token, newPassword } = req.body;
  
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
    
    // Generate reset token
    const resetToken = generateResetToken();
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour
    
    // Save reset token in database
    await db.createPasswordResetToken(email, hashResetToken(resetToken), expiresAt);
    
    // Send reset email
    try {
      const resetUrl = `${process.env.APP_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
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
    if (typeof newPassword !== 'string' || newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' });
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
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    await db.updateUser(user.id, { passwordHash: hashedPassword });
    
    // Mark token as used
    await db.markPasswordResetTokenUsed(tokenHash);
    
    return res.status(200).json({ 
      success: true, 
      message: "Password updated successfully" 
    });
  }
  
  return res.status(400).json({ error: "Invalid request" });
}

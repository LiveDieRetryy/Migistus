import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";
import { sanitizeAdminUser } from "@/lib/userSanitizer";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { BCRYPT_COST, needsPasswordRehash } from "@/lib/passwords";
import { randomInt, randomUUID, createHash } from 'crypto';
import { sql } from '@vercel/postgres';
import { sendEmail } from '@/lib/email';
import {
  createTrustedAdminDevice,
  isTrustedAdminDevice,
  recordStaffSecurityEvent,
} from '@/lib/trustedDevices';
import { staffPortalPath, type StaffRole } from '@/lib/staffRoles';

const hashCode = (code: string) => createHash('sha256').update(code).digest('hex');

async function resolveStaffRole(userId: number): Promise<StaffRole> {
  const profile = await db.getStaffRole(userId);
  return profile?.role || 'super_admin';
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  
  const { username, password, challengeId, mfaCode, trustDevice } = req.body;
  const devAdminBypass =
    process.env.NODE_ENV !== 'production'
    && process.env.VERCEL_ENV !== 'production'
    && process.env.NEXT_PUBLIC_BETA_MODE_ENABLED !== 'false'
    && username === 'admin'
    && password === 'Admin';

  if (devAdminBypass) {
    const adminUser = await db.getUserByEmailOrUsername('admin');
    if (!adminUser || adminUser.tier !== 'Admin') {
      return res.status(500).json({ error: 'Development Admin account is not configured' });
    }
    const token = await createSession(adminUser.id, adminUser.username, adminUser.email, 'Admin', {
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'],
    });
    setSessionCookie(res, token, 'Admin');
    console.warn('[SECURITY] Development-only Admin bypass used');
    return res.status(200).json({
      success: true,
      developmentBypass: true,
      user: sanitizeAdminUser(adminUser),
    });
  }

  if (typeof password !== 'string' || password.length > 128) {
    if (!challengeId && !mfaCode) return res.status(401).json({ error: "Invalid credentials" });
  }

  if (challengeId && mfaCode) {
    const recoveryCode = /^[A-F0-9]{8}-[A-F0-9]{4}$/.test(String(mfaCode));
    if (!/^\d{6}$/.test(String(mfaCode)) && !recoveryCode) {
      return res.status(400).json({ error: 'Enter the 6-digit code or a recovery code' });
    }
    const challenge = await sql`
      SELECT c.*, u.username, u.email, u.tier
      FROM admin_mfa_challenges c
      JOIN users u ON u.id = c.user_id
      WHERE c.id = ${challengeId}::uuid
        AND c.used_at IS NULL
        AND c.expires_at > CURRENT_TIMESTAMP
      LIMIT 1
    `;
    if (!challenge.rows[0]) {
      return res.status(400).json({ error: 'Verification code expired. Sign in again.' });
    }
    const current = challenge.rows[0];
    let validCode = current.code_hash === hashCode(String(mfaCode));
    if (!validCode && recoveryCode) {
      const recovery = await sql`
        UPDATE mfa_recovery_codes
        SET used_at = CURRENT_TIMESTAMP
        WHERE id = (
          SELECT id FROM mfa_recovery_codes
          WHERE user_id = ${current.user_id}
            AND code_hash = ${hashCode(String(mfaCode))}
            AND used_at IS NULL
          LIMIT 1
        )
        RETURNING id
      `;
      validCode = recovery.rows.length > 0;
    }
    if (!validCode) {
      await sql`
        UPDATE admin_mfa_challenges
        SET attempts = attempts + 1
        WHERE id = ${challengeId}::uuid
      `;
      if (Number(current.attempts) >= 4) {
        await sql`UPDATE admin_mfa_challenges SET used_at = CURRENT_TIMESTAMP WHERE id = ${challengeId}::uuid`;
      }
      return res.status(401).json({ error: 'Invalid verification code' });
    }
    await sql`UPDATE admin_mfa_challenges SET used_at = CURRENT_TIMESTAMP WHERE id = ${challengeId}::uuid`;
    const currentStaffProfile = await db.getStaffRole(current.user_id);
    if (currentStaffProfile?.active === false) {
      return res.status(403).json({ error: 'This staff account is inactive' });
    }
    const currentRole = await resolveStaffRole(current.user_id);
    const token = await createSession(current.user_id, current.username, current.email, current.tier, {
      ipAddress: getClientIp(req),
      userAgent: req.headers['user-agent'],
    });
    setSessionCookie(res, token, current.tier);
    if (trustDevice === true) {
      await createTrustedAdminDevice(res, current.user_id, req);
      try {
        await recordStaffSecurityEvent({
          userId: Number(current.user_id),
          eventType: 'trusted_device_created',
          severity: 'high',
          details: { challengeId },
          req,
        });
      } catch (error) {
        console.error('Failed to record trusted device creation:', error);
      }
    }
    try {
      await db.createAnalyticsEvent({
        eventType: 'admin_mfa_login',
        userId: Number(current.user_id),
        metadata: { challengeId, ip: getClientIp(req) },
      });
    } catch (error) {
      console.error('Failed to record Admin MFA login event:', error);
    }
    try {
      await db.queueEmail({
        recipientEmail: current.email,
        recipientName: current.username,
        subject: 'New MIGISTUS Admin sign-in',
        textContent: `A new Kingdom sign-in occurred from ${getClientIp(req)}. If this was not you, reset your password and revoke all sessions immediately.`,
        htmlContent: `<p>A new Kingdom sign-in occurred from <strong>${getClientIp(req)}</strong>.</p><p>If this was not you, reset your password and revoke all sessions immediately.</p>`,
        priority: 'high',
      });
    } catch (error) {
      console.error('Failed to queue Admin sign-in alert:', error);
    }
    return res.status(200).json({
      success: true,
      mfaVerified: true,
      staffRole: currentRole,
      portalPath: staffPortalPath(currentRole),
    });
  }

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const rateKey = `admin:${getClientIp(req)}:${username.toLowerCase()}`;
  if (isRateLimited(rateKey, 5, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
  }

  try {
    const adminUser = await db.getUserByEmailOrUsername(String(username).toLowerCase());
    const passwordHash = adminUser?.password_hash || adminUser?.password;

    if (
      !adminUser ||
      adminUser.tier !== "Admin" ||
      !passwordHash ||
      !(await bcrypt.compare(password, passwordHash))
    ) {
      return res.status(401).json({ error: "Invalid admin credentials" });
    }
    if (adminUser.password_reset_required === true) {
      return res.status(403).json({
        error: 'A security update requires you to reset your password before signing in.',
        code: 'PASSWORD_RESET_REQUIRED',
      });
    }
    const staffProfile = await db.getStaffRole(adminUser.id);
    if (staffProfile && staffProfile.active === false) {
      return res.status(403).json({ error: 'This staff account is inactive' });
    }
    const staffRole = await resolveStaffRole(adminUser.id);
    if (needsPasswordRehash(passwordHash)) {
      await db.updateUser(adminUser.id, {
        passwordHash: await bcrypt.hash(password, BCRYPT_COST),
      });
    }

    if (await isTrustedAdminDevice(req, adminUser.id)) {
      const token = await createSession(adminUser.id, adminUser.username, adminUser.email, 'Admin', {
        ipAddress: getClientIp(req),
        userAgent: req.headers['user-agent'],
      });
      setSessionCookie(res, token, 'Admin');
      try {
        await recordStaffSecurityEvent({
          userId: Number(adminUser.id),
          eventType: 'trusted_device_login',
          severity: 'info',
          details: { role: staffRole },
          req,
        });
      } catch (error) {
        console.error('Failed to record trusted device login:', error);
      }
      return res.status(200).json({
        success: true,
        trustedDevice: true,
        staffRole,
        portalPath: staffPortalPath(staffRole),
        user: sanitizeAdminUser(adminUser),
      });
    }

    const code = randomInt(100000, 1000000).toString();
    const challengeId = randomUUID();
    await sql`
      INSERT INTO admin_mfa_challenges (id, user_id, code_hash, expires_at)
      VALUES (${challengeId}::uuid, ${adminUser.id}, ${hashCode(code)}, CURRENT_TIMESTAMP + INTERVAL '10 minutes')
    `;
    await sendEmail({
      to: adminUser.email,
      subject: 'MIGISTUS Admin Sign-In Verification',
      text: `Your MIGISTUS admin sign-in code is ${code}. It expires in 10 minutes.`,
      html: `<p>Your MIGISTUS admin sign-in code is:</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>This code expires in 10 minutes.</p>`,
    });

    return res.status(200).json({
      success: true,
      mfaRequired: true,
      challengeId,
      maskedEmail: adminUser.email.replace(/(^.).*(@.*$)/, '$1***$2'),
      user: sanitizeAdminUser(adminUser),
      staffRole,
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

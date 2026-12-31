import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";
import { BCRYPT_COST, needsPasswordRehash } from "@/lib/passwords";
import { ensureVerificationEmail } from "@/lib/verificationEmail";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Missing fields" });
  }

  const rateKey = `login:${getClientIp(req)}:${email.toLowerCase()}`;
  if (isRateLimited(rateKey, 5, 15 * 60 * 1000)) {
    return res.status(429).json({ error: 'Too many login attempts. Try again later.' });
  }
  
  if (typeof password !== 'string' || password.length < 1 || password.length > 128) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  try {
    console.log("🔐 Using database authentication");
    const user = await db.getUserByEmailOrUsername(email.toLowerCase());
    console.log("✅ Database query successful, user found:", !!user);

    if (!user) {
      console.log("❌ User not found:", email);
      return res.status(401).json({ error: "Invalid credentials" });
    }
    if (user.tier === 'Admin' || user.tier === 'Supplier') {
      console.log("⚠️ Privileged account attempted member login");
      return res.status(401).json({ error: "Use the dedicated staff or supplier sign-in page" });
    }

    // Check if user is banned
    if (user.banned) {
      return res.status(403).json({ error: "Account has been suspended" });
    }
    if (user.password_reset_required === true) {
      return res.status(403).json({
        error: 'A security update requires you to reset your password before signing in.',
        code: 'PASSWORD_RESET_REQUIRED',
        email: user.email,
      });
    }

    // Handle users without passwords (legacy accounts)
    const passwordHash = user.password_hash || user.password;
    if (!passwordHash) {
      console.log("❌ User has no password stored");
      return res.status(401).json({ 
        error: "Account needs password setup. Please contact support or reset your password." 
      });
    }

    console.log("🔐 Validating password...");
    const valid = await bcrypt.compare(password, passwordHash);

    if (!valid) {
      console.log("❌ Invalid password for user:", user.username);
      return res.status(401).json({ error: "Invalid credentials" });
    }

    if (user.email_verified === false) {
      console.log("⚠️ Email not verified for user:", email);
      const verificationEmailStatus = await ensureVerificationEmail(user.email, user.username);
      return res.status(403).json({
        error: "Email not verified",
        code: "EMAIL_NOT_VERIFIED",
        email: user.email,
        username: user.username,
        message: "Please verify your email address before logging in.",
        verificationEmailStatus,
      });
    }

    if (needsPasswordRehash(passwordHash)) {
      await db.updateUser(user.id, {
        passwordHash: await bcrypt.hash(password, BCRYPT_COST),
      });
    }

    console.log("✅ Password validated successfully for user:", user.username);

    // Create session using session library
    const sessionToken = await createSession(
      user.id, 
      user.username, 
      user.email, 
      user.tier || "Initiate"
    );
    
    setSessionCookie(res, sessionToken, user.tier || 'Initiate');

    // Update last login in database
    await db.updateLastLogin(user.id);

    // Return user data (without sensitive information)
    const userResponse = {
      id: user.id,
      username: user.username,
      email: user.email,
      tier: user.tier || "Initiate",
      firstName: user.first_name || user.firstName || "",
      lastName: user.last_name || user.lastName || "",
      country: user.country || "",
      state: user.state || "",
      city: user.city || "",
      phoneNumber: user.phone_number || user.phoneNumber || "",
      dateOfBirth: user.date_of_birth || user.dateOfBirth || "",
      avatar: user.avatar || null,
      bio: user.bio || "",
      joinDate: user.created_at || user.joinDate || new Date().toISOString().split('T')[0],
      verified: user.verified || false,
    };

    res.status(200).json({ 
      success: true, 
      user: userResponse,
      session: {
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
      message: `Welcome back, ${user.username}!`
    });
  } catch (error) {
    console.error("Login error:", error);
    return res.status(500).json({ error: "Internal server error during login" });
  }
}

import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { db } from "@/lib/db";
import { createSession, setSessionCookie } from "@/lib/session";
import { sanitizeAdminUser } from "@/lib/userSanitizer";
import { getClientIp, isRateLimited } from "@/lib/rateLimit";

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }
  
  const { username, password } = req.body;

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

    const sessionToken = await createSession(
      adminUser.id,
      adminUser.username,
      adminUser.email,
      adminUser.tier
    );
    setSessionCookie(res, sessionToken);

    return res.status(200).json({
      success: true,
      user: sanitizeAdminUser(adminUser),
      session: {
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
    });
  } catch (error) {
    console.error("Admin login error:", error);
    return res.status(500).json({ error: "Internal server error" });
  }
}

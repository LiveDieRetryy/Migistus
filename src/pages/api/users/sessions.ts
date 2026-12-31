import type { NextApiRequest, NextApiResponse } from "next";
import { db } from '@/lib/db';
import { getSessionFromRequest, requireAdmin } from '@/lib/session';

interface SessionRecord {
  last_active?: string | number | Date;
  user_id?: number;
  session_id?: string;
  created_at?: string;
  current_page?: string;
  user_agent?: string;
  ip_address?: string;
  is_active?: boolean;
  username?: string;
  email?: string;
  tier?: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "GET") {
    const adminSession = await requireAdmin(req, res);
    if (!adminSession) return;

    try {
      // Get all active sessions from database
      const sessions = await db.getAllActiveSessions();
      
      // Filter to only sessions active in last 24 hours
      const now = Date.now();
      const activeSessions = sessions.filter((s: SessionRecord) => {
        const lastActivity = s.last_active;
        if (!lastActivity) return false;
        const sessionAge = now - new Date(lastActivity).getTime();
        return sessionAge < 24 * 60 * 60 * 1000;
      });
      
      // Format response to match expected structure
      const formattedSessions = activeSessions.map((s: SessionRecord) => ({
        userId: s.user_id,
        sessionId: s.session_id,
        loginTime: s.created_at,
        lastActivity: s.last_active,
        currentPage: s.current_page,
        userAgent: s.user_agent,
        ip: s.ip_address,
        isActive: s.is_active,
        username: s.username,
        email: s.email,
        tier: s.tier
      }));
      
      return res.status(200).json(formattedSessions);
    } catch (error) {
      console.error('Error in sessions GET:', error);
      return res.status(200).json([]);
    }
  }

  if (req.method === "POST") {
    try {
      const session = await getSessionFromRequest(req);
      if (!session) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { page } = req.body;
      await db.updateSessionActivity(session.userId, page);
      
      return res.status(200).json({ success: true });
    } catch (error) {
      console.error('Error in sessions POST:', error);
      return res.status(500).json({ error: "Failed to update session" });
    }
  }

  res.setHeader("Allow", ["GET", "POST"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}


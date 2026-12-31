import type { NextApiRequest, NextApiResponse } from "next";
import { db } from '@/lib/db';
import { getSessionFromRequest, requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === "POST") {
    try {
      const authSession = await getSessionFromRequest(req);
      if (!authSession) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { sessionId, type, action, details, page } = req.body;
      
      if (!sessionId) {
        return res.status(400).json({ error: "sessionId is required" });
      }

      const userAgent = req.headers['user-agent'] || 'unknown';
      const ipAddress = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'unknown';

      // Create analytics event
      const event = await db.createAnalyticsEvent({
        eventType: type || 'navigation',
        userId: authSession.userId,
        sessionId,
        pageUrl: page,
        metadata: {
          action: action || 'page_visit',
          details: details || {},
          userAgent,
          ip: ipAddress
        },
        userAgent,
        ipAddress
      });

      // Update or create session
      const dbSession = await db.createUserSession({
        userId: authSession.userId,
        sessionId,
        currentPage: page,
        userAgent,
        ipAddress
      });

      return res.status(200).json({ 
        success: true, 
        activity: event,
        session: dbSession
      });
      
    } catch (error) {
      console.error('Live tracking error:', error);
      return res.status(500).json({ error: "Failed to track activity" });
    }
  }
  
  if (req.method === "GET") {
    const session = await requireAdmin(req, res);
    if (!session) return;

    try {
      const { userId, sessionId, type, limit = 50 } = req.query;

      const events = await db.getAnalyticsEvents({
        userId: userId ? parseInt(userId as string) : undefined,
        sessionId: sessionId as string,
        eventType: type as string,
        limit: parseInt(limit as string)
      });

      return res.status(200).json(events);
      
    } catch (error) {
      console.error('Live tracking GET error:', error);
      return res.status(500).json({ error: "Failed to get activities" });
    }
  }
  
  res.setHeader("Allow", ["GET", "POST"]);
  res.status(405).end(`Method ${req.method} Not Allowed`);
}


import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest, getSessionToken } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'GET') {
    return res.status(200).json({ sessions: await db.getUserActiveSessions(session.userId) });
  }

  if (req.method === 'POST') {
    if (req.body.action === 'revoke-others') {
      const count = await db.revokeOtherUserSessions(session.userId, getSessionToken(req) || undefined);
      return res.status(200).json({ revoked: count });
    }
    const sessionId = Number(req.body.sessionId);
    if (!Number.isInteger(sessionId)) return res.status(400).json({ error: 'Session ID required' });
    const revoked = await db.revokeSessionForUser(session.userId, sessionId);
    if (!revoked) return res.status(404).json({ error: 'Session not found' });
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}

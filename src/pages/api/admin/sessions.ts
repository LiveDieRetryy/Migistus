import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }
  if (req.method !== 'DELETE') {
    res.setHeader('Allow', ['DELETE']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const sessionId = Number(req.body?.id);
  if (!Number.isInteger(sessionId)) {
    return res.status(400).json({ error: 'Session ID required' });
  }
  const result = await sql`
    UPDATE sessions
    SET revoked_at = CURRENT_TIMESTAMP
    WHERE id = ${sessionId}
      AND revoked_at IS NULL
      AND user_id <> ${session.userId}
    RETURNING id
  `;
  return res.status(200).json({ revoked: result.rows.length });
}

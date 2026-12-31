import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const session = await getSessionFromRequest(req);

  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  return res.status(200).json({ userId: session.userId });
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { parse } from 'cookie';
import { isBetaModeEnabled } from '@/lib/betaMode';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const cookies = parse(req.headers.cookie || '');
  return res.status(200).json({
    betaModeEnabled: await isBetaModeEnabled(),
    authorized: cookies.betaAuth === 'true',
  });
}

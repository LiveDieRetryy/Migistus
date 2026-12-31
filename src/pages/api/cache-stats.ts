import { NextApiRequest, NextApiResponse } from 'next';
import { appCache as cache } from '@/lib/cache';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    const stats = cache.getStats();
    return res.status(200).json({
      success: true,
      cache: stats
    });
  }

  if (req.method === 'DELETE') {
    const session = await requireAdmin(req, res);
    if (!session) return;

    // Clear all cache
    cache.clear();
    return res.status(200).json({
      success: true,
      message: 'Cache cleared'
    });
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

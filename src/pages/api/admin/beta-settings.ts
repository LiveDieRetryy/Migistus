import type { NextApiRequest, NextApiResponse } from 'next';
import { requireAdmin } from '@/lib/session';
import { isBetaModeEnabled, setBetaModeEnabled } from '@/lib/betaMode';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    return res.status(200).json({
      betaModeEnabled: await isBetaModeEnabled(),
      betaPassword: process.env.BETA_PASSWORD ? '***hidden***' : 'not set'
    });
  } else if (req.method === 'POST') {
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled must be a boolean' });
    }

    await setBetaModeEnabled(enabled, session.userId);
    return res.status(200).json({
      success: true,
      betaModeEnabled: enabled,
      requiresRedeploy: false,
    });
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

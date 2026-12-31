import type { NextApiRequest, NextApiResponse } from 'next';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    // Get current beta mode status
    const betaModeEnabled = process.env.NEXT_PUBLIC_BETA_MODE_ENABLED !== 'false';
    return res.status(200).json({
      betaModeEnabled,
      betaPassword: process.env.BETA_PASSWORD ? '***hidden***' : 'not set'
    });
  } else if (req.method === 'POST') {
    // Toggle beta mode (requires redeployment or server restart to persist)
    // For now, return instructions for admin
    const { enabled } = req.body;

    if (typeof enabled !== 'boolean') {
      return res.status(400).json({ error: 'enabled must be a boolean' });
    }

    // Note: This requires environment variable change and deployment
    return res.status(200).json({
      success: true,
      message: 'To permanently change beta mode, update NEXT_PUBLIC_BETA_MODE_ENABLED in your environment variables',
      instruction: enabled
        ? 'Set NEXT_PUBLIC_BETA_MODE_ENABLED=true (or omit it - defaults to true)'
        : 'Set NEXT_PUBLIC_BETA_MODE_ENABLED=false',
      currentValue: process.env.NEXT_PUBLIC_BETA_MODE_ENABLED || 'true (default)',
      requiresRedeploy: true
    });
  } else {
    res.status(405).json({ error: 'Method not allowed' });
  }
}

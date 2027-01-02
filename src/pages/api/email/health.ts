import type { NextApiRequest, NextApiResponse } from 'next';
import { verifyEmailConnection } from '@/lib/email';
import { requireAdmin } from '@/lib/session';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await requireAdmin(req, res);
  if (!session) return;

  try {
    const isConnected = await verifyEmailConnection();
    
    if (isConnected) {
      return res.status(200).json({
        success: true,
        message: 'Email server connection verified',
        config: {
          hostConfigured: Boolean(process.env.SMTP_HOST),
          portConfigured: Boolean(process.env.SMTP_PORT),
          userConfigured: Boolean(process.env.SMTP_USER),
          fromConfigured: Boolean(process.env.FROM_EMAIL),
        }
      });
    } else {
      return res.status(503).json({
        success: false,
        message: 'Email server connection failed',
        error: 'Could not connect to the configured email provider.'
      });
    }
  } catch (error) {
    console.error('Email health check error:', error);
    return res.status(500).json({
      success: false,
      message: 'Email health check failed',
      error: 'The email provider check could not be completed.'
    });
  }
}

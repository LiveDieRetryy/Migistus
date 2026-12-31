import type { NextApiRequest, NextApiResponse } from "next";
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { method } = req;

    if (method === 'GET') {
      const balance = await db.getUserWalletBalance(session.userId);
      return res.status(200).json({
        balance,
        userId: session.userId
      });
    } 
    
    else {
      res.setHeader('Allow', ['GET']);
      return res.status(405).json({ error: `Method ${method} Not Allowed` });
    }

  } catch (error) {
    console.error('Wallet balance API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

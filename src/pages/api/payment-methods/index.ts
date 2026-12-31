import { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import { paymentStorage } from '@/utils/paymentStorage';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const session = await getSessionFromRequest(req);
    if (!session) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    if (req.method === 'GET') {
      // Get user's payment methods
      const methods = await paymentStorage.getUserPaymentMethods(session.userId);
      
      // Remove sensitive token data
      const safeMethods = methods.map((m: any) => ({
        id: m.id,
        type: m.type,
        provider: m.provider,
        last4: m.last4,
        expiryMonth: m.expiryMonth,
        expiryYear: m.expiryYear,
        isDefault: m.isDefault,
        createdAt: m.createdAt
      }));

      return res.status(200).json({ methods: safeMethods });

    } else if (req.method === 'POST') {
      return res.status(501).json({
        error: 'Payment method provider verification is not configured'
      });

    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
    }

  } catch (error) {
    console.error('Payment methods API error:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

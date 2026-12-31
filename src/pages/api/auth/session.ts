import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = await getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const user = await db.getUserById(session.userId);
  if (!user || user.banned) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  return res.status(200).json({
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      tier: user.tier || 'Initiate',
      firstName: user.first_name || user.firstName || '',
      lastName: user.last_name || user.lastName || '',
      avatar: user.avatar || null,
      stripeCustomerId: user.stripe_customer_id || undefined,
      stripeSubscriptionId: user.stripe_subscription_id || undefined,
      stripeSubscriptionStatus: user.stripe_subscription_status || undefined,
      subscriptionCurrentPeriodEnd: user.subscription_current_period_end || undefined,
    },
    expiresAt: new Date(session.expiresAt).toISOString(),
  });
}

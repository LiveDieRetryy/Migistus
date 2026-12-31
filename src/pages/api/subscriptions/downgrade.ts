import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';
import { canUseDirectTierChange } from '@/lib/authorization';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const session = await getSessionFromRequest(req);
  if (!session) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { targetTier } = req.body;
  if (targetTier !== 'Initiate') {
    return res.status(400).json({
      error: 'Paid tier upgrades must be completed through Stripe',
    });
  }

  const user = await db.getUserById(session.userId);
  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  if (!canUseDirectTierChange(targetTier, user.stripe_subscription_id)) {
    return res.status(409).json({
      error: 'An active Stripe subscription exists. Use the subscription cancellation flow.',
    });
  }

  await db.updateUser(session.userId, { tier: 'Initiate' });
  return res.status(200).json({ success: true, tier: 'Initiate' });
}

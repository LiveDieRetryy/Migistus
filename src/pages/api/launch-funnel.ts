import { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const productId = Number(req.body.productId);
  const eventType = String(req.body.eventType || '');
  if (!Number.isInteger(productId) || !['view', 'vote', 'pledge', 'checkout', 'purchase'].includes(eventType)) {
    return res.status(400).json({ error: 'Invalid funnel event' });
  }
  const session = await getSessionFromRequest(req);
  const event = await db.createLaunchFunnelEvent({
    userId: session?.userId,
    anonymousId: session ? undefined : String(req.body.anonymousId || '').slice(0, 100),
    productId,
    eventType,
    metadata: req.body.metadata && typeof req.body.metadata === 'object' ? req.body.metadata : {},
  });
  return res.status(201).json({ event });
}

import { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import { db } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });
  if (session.tier !== 'Supplier' && session.tier !== 'Admin') {
    return res.status(403).json({ error: 'Forbidden' });
  }

  if (!['GET', 'PUT'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'PUT']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    if (req.method === 'PUT') {
      const orderId = Number(req.body.orderId);
      const status = String(req.body.status || '');
      const trackingNumber = String(req.body.trackingNumber || '').trim().slice(0, 255);
      if (!Number.isInteger(orderId) || !['processing', 'shipped', 'delivered'].includes(status)) {
        return res.status(400).json({ error: 'Invalid fulfillment update' });
      }
      const order = await db.updateSupplierOrder(session.userId, orderId, {
        status,
        trackingNumber,
      });
      if (!order) return res.status(404).json({ error: 'Supplier order not found' });
      await db.recordOrderFulfillmentEvent({
        orderId,
        status,
        trackingNumber,
        actorId: session.userId,
      });
      if (status === 'delivered') {
        const { sql } = await import('@vercel/postgres');
        await sql`
          UPDATE payouts
          SET eligible_at = CURRENT_TIMESTAMP + INTERVAL '7 days',
              status = 'pending',
              updated_at = CURRENT_TIMESTAMP
          WHERE order_id = ${orderId}
        `;
      }
      const preferences = await db.getNotificationPreferences(Number(order.user_id));
      if (preferences?.notify_on_orders !== false) {
        await db.createNotification({
          userId: Number(order.user_id),
          type: 'order_update',
          title: `Order ${status}`,
          message: trackingNumber
            ? `Your order status is now ${status}. Tracking: ${trackingNumber}`
            : `Your order status is now ${status}.`,
          actionUrl: '/account/orders',
          actionText: 'View order',
          metadata: { orderId, status, trackingNumber },
          priority: 'normal',
        });
      }
      return res.status(200).json({ order });
    }
    const orders = await db.getSupplierOrders(session.userId);
    const payouts = await db.getSupplierPayouts(session.userId);
    return res.status(200).json({ orders, payouts });
  } catch (error) {
    console.error('Failed to load supplier orders:', error);
    return res.status(500).json({ error: 'Failed to load supplier orders' });
  }
}

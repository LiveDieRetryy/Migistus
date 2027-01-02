import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { sql } from '@vercel/postgres';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const session = await getSessionFromRequest(req);

      if (!session || !session.userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      // Check if it's an order ID or order number
      let order;
      if (isNaN(parseInt(id as string))) {
        order = await db.getOrderByNumber(id as string);
      } else {
        order = await db.getOrder(parseInt(id as string));
      }

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }

      // Only owner or admin can view order
      if (order.user_id !== session.userId && session.tier !== 'Admin') {
        return res.status(403).json({ error: 'Forbidden' });
      }

      const fulfillmentEvents = await db.getOrderFulfillmentEvents(Number(order.id));
      const refunds = order.user_id === session.userId
        ? (await db.getRefundsByUser(session.userId)).filter((refund: any) => Number(refund.order_id) === Number(order.id))
        : [];

      return res.status(200).json({ order: { ...order, fulfillment_events: fulfillmentEvents, refunds } });
    } catch (error) {
      console.error('Error fetching order:', error);
      return res.status(500).json({ error: 'Failed to fetch order' });
    }
  }

  if (req.method === 'PUT') {
    const session = await getSessionFromRequest(req);

    if (!session || !session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    // Only admins can update order status
    if (session.tier !== 'Admin') {
      return res.status(403).json({ error: 'Forbidden' });
    }

    try {
      const { status, trackingNumber } = req.body;

      if (!status) {
        return res.status(400).json({ error: 'Status is required' });
      }
      if (status === 'cancelled') {
        const existing = await db.getOrder(Number(id));
        if (
          existing?.settlement_locked
          || existing?.escrow_status === 'settled'
          || ['shipped', 'delivered'].includes(existing?.status)
        ) {
          return res.status(409).json({
            error: 'Cancellation is closed for settled or shipped orders. Create a staff-reviewed refund request instead.',
            code: 'SETTLEMENT_LOCKED',
          });
        }
      }

      const data: any = { trackingNumber };

      if (status === 'shipped') {
        data.shippedAt = new Date();
      } else if (status === 'delivered') {
        data.deliveredAt = new Date();
      } else if (status === 'cancelled') {
        data.cancelledAt = new Date();
      }

      const order = await db.updateOrderStatus(parseInt(id as string), status, data);

      if (!order) {
        return res.status(404).json({ error: 'Order not found' });
      }
      if (status === 'delivered') {
        await sql`
          UPDATE payouts
          SET eligible_at = CURRENT_TIMESTAMP + INTERVAL '7 days',
              status = 'pending',
              updated_at = CURRENT_TIMESTAMP
          WHERE order_id = ${order.id}
        `;
      }
      await db.recordOrderFulfillmentEvent({
        orderId: Number(id),
        status,
        trackingNumber,
        actorId: session.userId,
      });
      const preferences = await db.getNotificationPreferences(Number(order.user_id));
      if (preferences?.notify_on_orders !== false) {
        await db.createNotification({
          userId: Number(order.user_id),
          type: 'order_update',
          title: `Order ${status}`,
          message: trackingNumber
            ? `Your order was updated to ${status}. Tracking: ${trackingNumber}`
            : `Your order was updated to ${status}.`,
          actionUrl: '/account/orders',
          actionText: 'View order',
          metadata: { orderId: order.id, status, trackingNumber },
          priority: 'normal',
        });
      }

      return res.status(200).json({ order });
    } catch (error) {
      console.error('Error updating order:', error);
      return res.status(500).json({ error: 'Failed to update order' });
    }
  }

  res.status(405).json({ error: 'Method not allowed' });
}

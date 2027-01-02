import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';
import { sendEmail, emailTemplates } from '@/lib/email';
import { normalizeShippingAddress, OrderValidationError, resolveOrderItems } from '@/lib/orders';
import { APP_URL } from '@/lib/email';
import { CapacityError } from '@/lib/db';
import { recordGuildContribution } from '@/lib/guild';

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method === 'GET') {
    try {
      const session = await getSessionFromRequest(req);

      if (!session || !session.userId) {
        return res.status(401).json({ error: 'Unauthorized' });
      }

      const { limit, offset } = req.query;
      const orders = await db.getUserOrders(
        session.userId,
        parseInt(limit as string) || 50,
        parseInt(offset as string) || 0
      );

      return res.status(200).json({ orders });
    } catch (error) {
      console.error('Error fetching orders:', error);
      return res.status(500).json({ error: 'Failed to fetch orders' });
    }
  }

  if (req.method === 'POST') {
    const session = await getSessionFromRequest(req);

    if (!session || !session.userId) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    try {
      const { items, shippingAddress, billingAddress, notes } = req.body;

      if (!items || !Array.isArray(items) || items.length === 0) {
        return res.status(400).json({ error: 'Items are required' });
      }

      let normalizedItems;
      let totalAmount;
      try {
        const pricedOrder = await resolveOrderItems(items, async (productId) => {
          const product = await db.getProduct(productId);
          return product ? {
            id: Number(product.id),
            name: String(product.name),
            image: product.image ? String(product.image) : undefined,
            price: product.price,
            pledges: product.pledges,
            pricingTiers: product.pricing_tiers,
            stage: product.stage,
            status: product.status,
            stock: product.details?.stock ?? product.details?.stockAvailable,
            maxPerGuildMember: product.details?.maxPerGuildMember,
          } : null;
        });
        normalizedItems = pricedOrder.items;
        totalAmount = pricedOrder.totalAmount;
      } catch (error) {
        if (error instanceof OrderValidationError) {
          return res.status(400).json({ error: error.message });
        }
        throw error;
      }
      if (req.body.quote === true) {
        return res.status(200).json({ items: normalizedItems, totalAmount });
      }

      let normalizedShippingAddress;
      try {
        normalizedShippingAddress = normalizeShippingAddress(shippingAddress);
      } catch (error) {
        if (error instanceof OrderValidationError) {
          return res.status(400).json({ error: error.message });
        }
        throw error;
      }

      if (req.body.useWallet !== true) {
        return res.status(409).json({
          error: 'Only wallet-funded orders are currently supported'
        });
      }

      // Generate order number
      const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;

      const order = await db.createWalletOrder(session.userId, {
        orderNumber,
        totalAmount,
        items: normalizedItems,
        shippingAddress: normalizedShippingAddress,
        billingAddress,
        notes
      });
      await db.recordOrderFulfillmentEvent({
        orderId: Number(order.id),
        status: 'pending',
        note: 'Payment received; order is entering fulfillment',
        actorId: session.userId,
      });
      for (const item of normalizedItems) {
        await db.createLaunchFunnelEvent({
          userId: session.userId,
          productId: item.productId,
          eventType: 'purchase',
          metadata: { orderId: order.id, quantity: item.quantity, chargedAmount: item.totalPrice },
        });
        await recordGuildContribution({
          userId: session.userId,
          type: 'product_participation',
          points: 10,
          sourceType: 'order_item',
          sourceId: `${order.id}:${item.productId}`,
        });
      }
      await db.createNotification({
        userId: session.userId,
        type: 'order_update',
        title: 'Order confirmed',
        message: `Order ${orderNumber} is paid and entering fulfillment.`,
        actionUrl: `/account/orders/${order.id}`,
        actionText: 'View order',
        metadata: { orderId: order.id, orderNumber },
        priority: 'normal',
      });

      // Send order confirmation email
      try {
        const user = await db.getUserById(session.userId);
        if (user && user.email) {
          const orderDetailsUrl = `${APP_URL}/account/orders/${order.id}`;
          const emailTemplate = emailTemplates.orderConfirmation(
            user.username || user.email,
            orderNumber,
            `$${totalAmount.toFixed(2)}`,
            orderDetailsUrl
          );

          await sendEmail({
            to: user.email,
            subject: emailTemplate.subject,
            text: emailTemplate.text,
            html: emailTemplate.html
          });
        }
      } catch (emailError) {
        console.error('Failed to send order confirmation email:', emailError);
        // Don't fail the request - order was already created
      }

      return res.status(201).json({ order });
    } catch (error) {
      console.error('Error creating order:', error);
      if (error instanceof Error && error.message === 'Insufficient funds') {
        return res.status(400).json({ error: 'Insufficient wallet balance' });
      }
      if (error instanceof CapacityError) {
        return res.status(409).json({ error: error.message, code: 'CAPACITY_REACHED' });
      }
      return res.status(500).json({ error: 'Failed to create order' });
    }
  }

  res.status(405).json({ error: 'Method not allowed' });
}

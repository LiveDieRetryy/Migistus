import { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { getSessionFromRequest } from '@/lib/session';
import { CapacityError, db } from '@/lib/db';
import { normalizeShippingAddress, OrderValidationError, resolveOrderItems } from '@/lib/orders';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2026-02-25.clover',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });

  try {
    await db.releaseExpiredInventoryReservations();
    const { items, shippingAddress, billingAddress, notes } = req.body;
    const walletAmount = Math.max(0, Number(req.body.walletAmount || 0));
    let priced;
    try {
      priced = await resolveOrderItems(items, async (productId) => {
        const product = await db.getProduct(productId);
        return product ? {
          id: Number(product.id),
          name: String(product.name),
          image: product.image,
          price: product.price,
          pledges: product.pledges,
          pricingTiers: product.pricing_tiers,
          stage: product.stage,
          status: product.status,
        } : null;
      });
    } catch (error) {
      if (error instanceof OrderValidationError) return res.status(400).json({ error: error.message });
      throw error;
    }
    let normalizedShippingAddress;
    try {
      normalizedShippingAddress = normalizeShippingAddress(shippingAddress);
    } catch (error) {
      if (error instanceof OrderValidationError) return res.status(400).json({ error: error.message });
      throw error;
    }
    if (walletAmount > priced.totalAmount) {
      return res.status(400).json({ error: 'Wallet amount exceeds the order total' });
    }
    const cardAmount = Math.round((priced.totalAmount - walletAmount) * 100) / 100;
    if (cardAmount < 0.5) {
      return res.status(400).json({ error: 'Card amount must be at least $0.50 or pay entirely from wallet' });
    }

    const orderNumber = `ORD-${Date.now()}-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
    const order = await db.createPendingEscrowOrder(session.userId, {
      orderNumber,
      totalAmount: priced.totalAmount,
      walletAmount,
      items: priced.items,
      shippingAddress: normalizedShippingAddress,
      billingAddress,
      notes,
    });
    const intent = await stripe.paymentIntents.create({
      amount: Math.round(cardAmount * 100),
      currency: 'usd',
      automatic_payment_methods: { enabled: true },
      metadata: {
        type: 'guild_order',
        userId: String(session.userId),
        orderId: String(order.id),
        orderNumber,
        walletAmount: String(walletAmount),
        chargedAmount: String(priced.totalAmount),
      },
      description: `MIGISTUS guild order ${orderNumber}`,
    });
    await db.attachStripeIntentToOrder(Number(order.id), intent.id);
    return res.status(200).json({
      clientSecret: intent.client_secret,
      paymentIntentId: intent.id,
      order: { id: order.id, orderNumber, chargedAmount: priced.totalAmount, walletAmount, cardAmount },
    });
  } catch (error) {
    if (error instanceof CapacityError) {
      return res.status(409).json({ error: error.message, code: 'CAPACITY_REACHED' });
    }
    console.error('Guild checkout failed:', error);
    return res.status(500).json({ error: 'Unable to create checkout' });
  }
}

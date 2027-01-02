import type { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { recordGuildContribution } from '@/lib/guild';
import { db } from '@/lib/db';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2026-02-25.clover',
});

const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET || '';

// Disable body parsing for webhooks (Stripe needs raw body)
export const config = {
  api: {
    bodyParser: false,
  },
};

// Helper to read raw body
async function getRawBody(req: NextApiRequest): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
  }
  return Buffer.concat(chunks);
}

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const rawBody = await getRawBody(req);
    const sig = req.headers['stripe-signature'];

    if (!sig) {
      return res.status(400).json({ error: 'No signature provided' });
    }

    // Verify webhook signature
    let event: Stripe.Event;
    try {
      event = stripe.webhooks.constructEvent(rawBody, sig, webhookSecret);
    } catch (err) {
      console.error('Webhook signature verification failed:', err);
      return res.status(400).json({ 
        error: 'Webhook signature verification failed',
        details: err instanceof Error ? err.message : 'Unknown error'
      });
    }

    console.log('✅ Webhook verified:', event.type);

    const shouldProcess = await db.recordStripeEvent(event.id, event.type);
    if (!shouldProcess) {
      return res.status(200).json({ received: true, duplicate: true });
    }

    try {
      switch (event.type) {
      case 'payment_intent.succeeded': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        
        // Extract metadata
        const userId = parseInt(paymentIntent.metadata.userId);
        const amount = paymentIntent.amount / 100; // Convert from cents
        const type = paymentIntent.metadata.type || 'wallet_deposit';

        console.log(`💰 Payment succeeded: $${amount} for user ${userId}`);

        if (type === 'wallet_deposit' && userId) {
          await db.creditWalletFromStripe({
            userId,
            amount,
            paymentIntentId: paymentIntent.id,
            metadata: {
              paymentMethod: paymentIntent.payment_method,
              stripeChargeId: paymentIntent.latest_charge,
            }
          });
          console.log(`✅ Wallet deposit processed for user ${userId}`);
        }
        if (type === 'guild_order') {
          const order = await db.finalizeStripeOrder(paymentIntent.id);
          await db.recordOrderFulfillmentEvent({
            orderId: Number(order.id),
            status: 'pending',
            note: 'Payment received; pledged price is held in guild escrow',
            actorId: Number(paymentIntent.metadata.userId),
          });
          await db.createNotification({
            userId: Number(paymentIntent.metadata.userId),
            type: 'order_update',
            title: 'Guild order confirmed',
            message: `Order ${order.order_number} was paid. Your pledge price is held until the final guild price is determined.`,
            actionUrl: '/account/orders',
            actionText: 'View order',
            metadata: { orderId: order.id, paymentIntentId: paymentIntent.id },
          });
          await recordGuildContribution({
            userId: Number(paymentIntent.metadata.userId),
            type: 'product_participation',
            points: 10,
            sourceType: 'paid_order',
            sourceId: order.id,
          });
        }
        break;
      }

      case 'payment_intent.payment_failed': {
        const paymentIntent = event.data.object as Stripe.PaymentIntent;
        console.error('❌ Payment failed:', paymentIntent.id, paymentIntent.last_payment_error?.message);
        if (paymentIntent.metadata.type === 'guild_order') {
          await db.cancelStripeOrder(paymentIntent.id);
        }
        break;
      }

      case 'charge.refunded': {
        const charge = event.data.object as Stripe.Charge;
        const paymentIntentId = charge.payment_intent as string;
        const refunds = charge.refunds?.data || [];

        for (const refund of refunds) {
          if (!refund.id || refund.status !== 'succeeded') continue;
          await db.refundWalletFromStripe({
            paymentIntentId,
            refundId: refund.id,
            amount: refund.amount / 100,
            metadata: {
              chargeId: charge.id,
              reason: refund.reason,
            }
          });
        }
        break;
      }

      case 'customer.subscription.created':
      case 'customer.subscription.updated': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = parseInt(subscription.metadata.userId);
        const tier = subscription.metadata.tier; // 'guild' only
        const status = subscription.status;

        console.log(`🔔 Subscription ${event.type}: User ${userId}, Tier: ${tier}, Status: ${status}`);

        if (!userId) {
          console.error('No userId in subscription metadata');
          break;
        }

        let userTier: 'Initiate' | 'Guild';
        if (status === 'active' || status === 'trialing') {
          userTier = tier === 'guild' ? 'Guild' : 'Initiate';
        } else {
          userTier = 'Initiate';
        }

        const periodEnd = (subscription as any).current_period_end;
        await db.updateUser(userId, {
          tier: userTier,
          stripeSubscriptionId: subscription.id,
          stripeSubscriptionStatus: status,
          subscriptionCurrentPeriodEnd: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
        });

        console.log(`✅ Updated user ${userId} tier to ${userTier} (subscription ${subscription.id})`);
        break;
      }

      case 'customer.subscription.deleted': {
        const subscription = event.data.object as Stripe.Subscription;
        const userId = parseInt(subscription.metadata.userId);

        console.log(`🗑️ Subscription deleted: User ${userId}`);

        if (!userId) {
          console.error('No userId in subscription metadata');
          break;
        }

        await db.updateUser(userId, {
          tier: 'Initiate',
          stripeSubscriptionId: null,
          stripeSubscriptionStatus: 'canceled',
          subscriptionCurrentPeriodEnd: null,
        });

        console.log(`✅ Downgraded user ${userId} to Initiate tier`);
        break;
      }

      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice;
        const subscription = (invoice as any).subscription;
        const subscriptionId = typeof subscription === 'string' ? subscription : subscription?.id;

        if (subscriptionId) {
          console.log(`💳 Invoice paid for subscription ${subscriptionId}`);
          // Additional logic for successful recurring payments can go here
        }
        break;
      }

      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice;
        const subscription = (invoice as any).subscription;
        const subscriptionId = typeof subscription === 'string' ? subscription : subscription?.id;

        if (subscriptionId) {
          console.error(`❌ Invoice payment failed for subscription ${subscriptionId}`);
          // You might want to send an email notification to the user here
        }
        break;
      }

      default:
        console.log(`Unhandled event type: ${event.type}`);
      }
    } catch (error) {
      await db.releaseStripeEvent(event.id);
      throw error;
    }

    res.status(200).json({ received: true });

  } catch (error) {
    console.error('Webhook handler error:', error);
    return res.status(500).json({ 
      error: 'Webhook handler failed',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

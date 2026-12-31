import { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2026-02-25.clover',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!process.env.STRIPE_SECRET_KEY) return res.status(503).json({ error: 'Stripe is not configured' });

  const orders = await sql`
    SELECT id, stripe_payment_intent_id, payment_status, total_amount, user_id
    FROM orders
    WHERE payment_method = 'wallet+stripe'
      AND stripe_payment_intent_id IS NOT NULL
      AND updated_at > CURRENT_TIMESTAMP - INTERVAL '7 days'
  `;
  const mismatches = [];
  let checked = 0;
  for (const order of orders.rows) {
    try {
      const intent = await stripe.paymentIntents.retrieve(order.stripe_payment_intent_id);
      checked++;
      const expectedStatus = intent.status === 'succeeded' ? 'paid' : intent.status === 'canceled' ? 'failed' : 'pending';
      const stripeAmount = intent.amount / 100;
      if (expectedStatus !== order.payment_status) {
        mismatches.push({ orderId: order.id, issue: 'status', database: order.payment_status, stripe: expectedStatus });
      }
    } catch (error) {
      mismatches.push({ orderId: order.id, issue: 'stripe_lookup', message: error instanceof Error ? error.message : 'Unknown error' });
    }
  }
  return res.status(200).json({ checked, mismatches });
}

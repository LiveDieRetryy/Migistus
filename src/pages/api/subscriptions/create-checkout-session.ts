import type { NextApiRequest, NextApiResponse } from 'next';
import Stripe from 'stripe';
import { db } from '@/lib/db';
import { getSessionFromRequest } from '@/lib/session';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2026-02-25.clover',
});

// Price IDs from Stripe Dashboard
const PRICE_IDS = {
  guild: process.env.STRIPE_GUILD_PRICE_ID || '', // Guild Member - $9.99/month
};

export default async function handler(
  req: NextApiRequest,
  res: NextApiResponse
) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  try {
    const authSession = await getSessionFromRequest(req);
    if (!authSession) {
      return res.status(401).json({ error: 'Unauthorized' });
    }

    const { tier } = req.body;
    const userId = authSession.userId;

    if (!tier) {
      return res.status(400).json({ 
        error: 'Missing required fields',
        required: ['tier']
      });
    }

    // Validate tier
    if (tier !== 'guild') {
      return res.status(400).json({
        error: 'Invalid tier',
        validTiers: ['guild']
      });
    }

    // Get price ID for selected tier
    const priceId = PRICE_IDS[tier as 'guild'];
    
    if (!priceId) {
      return res.status(500).json({ 
        error: 'Price ID not configured',
        message: `Please set STRIPE_${tier.toUpperCase()}_PRICE_ID in environment variables`
      });
    }

    // Verify user exists
    const user = await db.getUserById(userId);
      
    if (!user) {
      return res.status(404).json({ 
        error: 'User not found',
        details: `User with ID ${userId} does not exist`
      });
    }

    if (!user.stripe_customer_id) {
      return res.status(400).json({ error: 'Stripe customer is not configured' });
    }

    // Create Stripe Checkout Session with MIGISTUS branding
    const session = await stripe.checkout.sessions.create({
      customer: user.stripe_customer_id,
      mode: 'subscription',
      payment_method_types: ['card'],
      line_items: [
        {
          price: priceId,
          quantity: 1,
        },
      ],
      success_url: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/account/subscription?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/account/subscription?canceled=true`,
      metadata: {
        userId: userId.toString(),
        tier: tier,
      },
      subscription_data: {
        metadata: {
          userId: userId.toString(),
          tier: tier,
        },
      },
      // Enable customer portal for subscription management
      allow_promotion_codes: true,
      billing_address_collection: 'auto',
      // MIGISTUS theme customization
      ui_mode: 'hosted', // Use Stripe-hosted checkout page
      custom_text: {
        submit: {
          message: 'Join the MIGISTUS guild and unlock exclusive features',
        },
      },
    });

    console.log(`✅ Created checkout session ${session.id} for user ${userId} - ${tier} tier`);

    res.status(200).json({ 
      sessionId: session.id,
      url: session.url
    });

  } catch (error) {
    console.error('Create checkout session error:', error);
    res.status(500).json({ 
      error: 'Failed to create checkout session',
      details: error instanceof Error ? error.message : 'Unknown error'
    });
  }
}

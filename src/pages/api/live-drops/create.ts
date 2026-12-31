import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { sendEmail, emailTemplates } from '@/lib/email';
import { requireAdmin } from '@/lib/session';
import { APP_URL } from '@/lib/email';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).end(`Method ${req.method} Not Allowed`);
  }

  const session = await requireAdmin(req, res);
  if (!session) return;

  try {
    const { productId, pledgeGoal, startTime, duration } = req.body;
    const parsedProductId = Number(productId);
    const parsedPledgeGoal = Number(pledgeGoal || 0);
    const durationHours = Number(duration || 24);
    const startDate = new Date(startTime);
    
    if (
      !Number.isInteger(parsedProductId) ||
      !startTime ||
      Number.isNaN(startDate.getTime()) ||
      !Number.isFinite(parsedPledgeGoal) ||
      parsedPledgeGoal < 0 ||
      !Number.isInteger(durationHours) ||
      durationHours <= 0 ||
      durationHours > 720
    ) {
      return res.status(400).json({ error: 'Invalid live drop fields' });
    }

    const product = await db.getProduct(parsedProductId);
    if (!product) {
      return res.status(404).json({ error: 'Product not found' });
    }

    const newDrop = await db.createLiveDrop({
      productId: parsedProductId,
      productName: String(product.name),
      pledgeGoal: parsedPledgeGoal,
      startTime: startDate.toISOString(),
      durationHours
    });

    // Send drop notification emails to opted-in users
    try {
      const { users: optedInUsers } = await db.getUsersWithMarketingOptIn();
      const dropUrl = `${APP_URL}/drops/${newDrop.id}`;

      // Calculate when drop ends
      const endDate = new Date(startDate.getTime() + (durationHours * 60 * 60 * 1000));
      const timeRemaining = Math.ceil((endDate.getTime() - Date.now()) / (60 * 1000));
      const endsIn = timeRemaining > 60 ? `${Math.ceil(timeRemaining / 60)}h` : `${timeRemaining}m`;

      for (const user of optedInUsers) {
        try {
          const emailTemplate = emailTemplates.dropNotification(
            user.username || user.email,
            String(product.name),
            dropUrl,
            endsIn
          );

          await sendEmail({
            to: user.email,
            subject: emailTemplate.subject,
            text: emailTemplate.text,
            html: emailTemplate.html
          });
        } catch (userEmailError) {
          console.error(`Failed to send drop notification to ${user.email}:`, userEmailError);
          // Continue with next user
        }
      }
    } catch (emailError) {
      console.error('Failed to send drop notifications:', emailError);
      // Don't fail the request - drop was already created
    }

    res.status(201).json({ success: true, drop: newDrop });
  } catch (error) {
    console.error('Error creating live drop:', error);
    res.status(500).json({ error: 'Failed to create live drop' });
  }
}

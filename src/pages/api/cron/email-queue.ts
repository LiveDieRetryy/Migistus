import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { safeSecretEqual } from '@/lib/security';
import { sql } from '@vercel/postgres';
import Stripe from 'stripe';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
  apiVersion: '2026-02-25.clover',
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const authorization = req.headers.authorization;
  if (!safeSecretEqual(authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const queued = await db.getQueuedEmails('pending', 25);
  let sent = 0;
  let failed = 0;
  await db.releaseExpiredInventoryReservations();
  for (const paymentIntentId of await db.getExpiredPendingStripeIntents()) {
    try {
      await stripe.paymentIntents.cancel(paymentIntentId);
      const cancelled = await db.cancelStripeOrder(paymentIntentId);
      if (cancelled) {
        const user = await db.getUserById(Number(cancelled.user_id));
        if (user?.email && !cancelled.recovery_email_sent_at) {
          await db.queueEmail({
            recipientEmail: user.email,
            recipientName: user.username,
            subject: 'Your MIGISTUS checkout was not completed',
            textContent: `Your payment for ${cancelled.order_number} was not completed. No charge was captured, and any wallet amount applied was restored. Return to the product page to try again.`,
            htmlContent: `<p>Your payment for <strong>${cancelled.order_number}</strong> was not completed.</p><p>No charge was captured, and any wallet amount applied was restored. Return to MIGISTUS to try again.</p>`,
            priority: 'low',
          });
          await sql`
            UPDATE orders
            SET recovery_email_sent_at = CURRENT_TIMESTAMP
            WHERE id = ${cancelled.id}
          `;
        }
      }
    } catch (error) {
      console.error('Failed to cancel expired checkout:', paymentIntentId, error);
    }
  }

  for (const queuedEmail of queued) {
    const email = await db.claimQueuedEmail(queuedEmail.id);
    if (!email) continue;

    const delivered = await sendEmail({
      to: email.recipient_email,
      subject: email.subject,
      text: email.text_content || email.html_content,
      html: email.html_content,
    });

    if (delivered) {
      await db.markEmailSent(email.id);
      sent += 1;
    } else {
      await db.markEmailFailed(email.id, 'SMTP delivery failed');
      failed += 1;
    }
    if (new Date().getUTCHours() === 6) {
      const digestUsers = await sql`
        SELECT u.id, u.email, u.username, p.digest_frequency
        FROM users u
        JOIN notification_preferences p ON p.user_id = u.id
        WHERE p.digest_frequency IN ('daily', 'weekly')
          AND (
            p.last_digest_sent_at IS NULL
            OR (
              p.digest_frequency = 'daily'
              AND p.last_digest_sent_at < CURRENT_TIMESTAMP - INTERVAL '23 hours'
            )
            OR (
              p.digest_frequency = 'weekly'
              AND EXTRACT(DOW FROM CURRENT_TIMESTAMP) = 1
              AND p.last_digest_sent_at < CURRENT_TIMESTAMP - INTERVAL '6 days'
            )
          )
      `;
      for (const user of digestUsers.rows) {
        const notifications = await db.getUnreadNotifications(Number(user.id));
        if (notifications.length === 0) continue;
        const items = notifications.slice(0, 20).map((notification: any) =>
          `<li><strong>${String(notification.title).replace(/[&<>]/g, '')}</strong><br/>${String(notification.message).replace(/[&<>]/g, '')}</li>`
        ).join('');
        await db.queueEmail({
          recipientEmail: user.email,
          recipientName: user.username,
          subject: `Your MIGISTUS ${user.digest_frequency} update`,
          textContent: notifications.slice(0, 20).map((notification: any) => `${notification.title}: ${notification.message}`).join('\n\n'),
          htmlContent: `<h2>Your MIGISTUS update</h2><ul>${items}</ul><p><a href="${process.env.APP_URL || 'https://www.migistus.com'}/notifications">View all notifications</a></p>`,
          priority: 'low',
        });
        await sql`
          UPDATE notification_preferences
          SET last_digest_sent_at = CURRENT_TIMESTAMP
          WHERE user_id = ${user.id}
        `;
      }
    }
  }

  return res.status(200).json({
    success: true,
    processed: sent + failed,
    sent,
    failed,
  });
}

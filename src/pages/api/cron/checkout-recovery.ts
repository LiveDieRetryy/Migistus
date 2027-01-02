import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { safeSecretEqual } from '@/lib/security';
import { emailTemplates, sendEmail } from '@/lib/email';
import { recordBackgroundJob } from '@/lib/backgroundJobs';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!['GET', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const outcome = await recordBackgroundJob('checkout-recovery', async () => {
  const candidates = await sql`
    SELECT o.id, o.order_number, o.total_amount, u.email, u.username
    FROM orders o
    JOIN users u ON u.id = o.user_id
    WHERE o.payment_status = 'pending'
      AND o.recovery_email_sent_at IS NULL
      AND o.created_at < CURRENT_TIMESTAMP - INTERVAL '1 hour'
      AND o.created_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
    ORDER BY o.created_at
    LIMIT 100
  `;
  const results = [];
  for (const order of candidates.rows) {
    const template = emailTemplates.checkoutRecovery(
      String(order.username || 'MIGISTUS member'),
      String(order.order_number),
      Number(order.total_amount || 0)
    );
    const sent = await sendEmail({
      to: order.email,
      subject: template.subject,
      text: template.text,
      html: template.html,
    });
    if (sent) {
      await sql`
        UPDATE orders
        SET recovery_email_sent_at = CURRENT_TIMESTAMP
        WHERE id = ${order.id} AND payment_status = 'pending'
      `;
    }
    results.push({ orderId: order.id, sent });
  }
  return { processed: results.length, metadata: { results } };
  });
  return res.status(200).json({ processed: outcome.processed || 0, results: outcome.metadata?.results || [] });
}

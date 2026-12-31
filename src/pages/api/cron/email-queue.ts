import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { sendEmail } from '@/lib/email';
import { safeSecretEqual } from '@/lib/security';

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
  }

  return res.status(200).json({
    success: true,
    processed: sent + failed,
    sent,
    failed,
  });
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { safeSecretEqual } from '@/lib/security';
import { sendEmail } from '@/lib/email';
import { recordBackgroundJob } from '@/lib/backgroundJobs';

function escapeHtml(value: unknown) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!['GET', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const outcome = await recordBackgroundJob('supplier-document-reminders', async () => {
    const due = await sql`
      SELECT d.id, d.title, d.due_at, d.application_id,
        u.email, u.username
      FROM supplier_document_requests d
      JOIN users u ON u.id = d.supplier_user_id
      WHERE d.status = 'requested'
        AND d.reminder_sent_at IS NULL
        AND d.due_at IS NOT NULL
        AND d.due_at < CURRENT_TIMESTAMP + INTERVAL '2 days'
        AND COALESCE(u.is_active, true) = true
      LIMIT 100
    `;
    let sentCount = 0;
    for (const request of due.rows) {
      const sent = await sendEmail({
        to: request.email,
        subject: `Action required: ${request.title}`,
        text: `Hi ${request.username},\n\nMIGISTUS still needs the requested supplier document “${request.title}”. It is due ${new Date(request.due_at).toLocaleString()}.\n\nOpen your supplier portal to upload it: https://www.migistus.com/supplier-dashboard`,
        html: `<p>Hi ${escapeHtml(request.username)},</p><p>MIGISTUS still needs the requested supplier document <strong>${escapeHtml(request.title)}</strong>.</p><p>Due: ${escapeHtml(new Date(request.due_at).toLocaleString())}</p><p><a href="https://www.migistus.com/supplier-dashboard">Open Supplier Portal</a></p>`,
      });
      if (sent) {
        sentCount += 1;
        await sql`
          UPDATE supplier_document_requests
          SET reminder_sent_at = CURRENT_TIMESTAMP
          WHERE id = ${request.id}
        `;
      }
    }
    return { processed: sentCount, metadata: { candidates: due.rows.length } };
  });
  return res.status(200).json({ processed: outcome.processed || 0 });
}

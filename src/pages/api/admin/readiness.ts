import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { APP_URL } from '@/lib/email';
import { MASTER_ADMIN_EMAIL } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  const admin = await sql`
    SELECT id, email FROM users
    WHERE tier = 'Admin' AND LOWER(email) = ${MASTER_ADMIN_EMAIL}
    LIMIT 1
  `;
  return res.status(200).json({
    checks: {
      publicUrl: APP_URL,
      publicUrlHttps: APP_URL.startsWith('https://'),
      publicUrlNotLocalhost: !APP_URL.includes('localhost'),
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS),
      fromEmailConfigured: Boolean(process.env.FROM_EMAIL),
      masterAdminEmail: MASTER_ADMIN_EMAIL,
      masterAdminExists: admin.rows.length > 0,
      stripeConfigured: Boolean(process.env.STRIPE_SECRET_KEY && process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY),
      payoutProcessorConfigured: Boolean(process.env.PAYOUT_PROCESSOR_URL && process.env.PAYOUT_PROCESSOR_KEY),
      cronConfigured: Boolean(process.env.CRON_SECRET),
      blobConfigured: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
      stripeWebhookConfigured: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      staffAttachmentKeyConfigured: Boolean(process.env.STAFF_CHAT_ATTACHMENT_KEY || process.env.BLOB_READ_WRITE_TOKEN),
    },
  });
}

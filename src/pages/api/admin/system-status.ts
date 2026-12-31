import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || session.staffRole !== 'super_admin' || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }
  if (req.method !== 'GET') {
    if (req.method === 'POST' && req.body?.action === 'retry-failed-emails') {
      const result = await sql`
        UPDATE email_queue
        SET status = 'pending',
          attempts = 0,
          last_error = null
        WHERE status = 'failed'
        RETURNING id
      `;
      return res.status(200).json({ retried: result.rows.length });
    }
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM email_queue WHERE status = 'failed') AS failed_emails,
      (SELECT COUNT(*)::int FROM email_queue WHERE status = 'pending') AS pending_emails,
      (SELECT COUNT(*)::int FROM payouts WHERE status IN ('held', 'failed')) AS payout_exceptions,
      (SELECT COUNT(*)::int FROM payouts WHERE status = 'pending') AS pending_payouts,
      (SELECT COUNT(*)::int FROM support_tickets WHERE status IN ('open', 'waiting-on-staff')) AS open_support,
      (SELECT COUNT(*)::int FROM admin_approval_requests WHERE status = 'pending' AND expires_at > CURRENT_TIMESTAMP) AS pending_approvals,
      (SELECT COUNT(*)::int FROM staff_security_events WHERE severity IN ('high', 'critical') AND resolved_at IS NULL) AS security_alerts,
      (SELECT COUNT(*)::int FROM admin_trusted_devices WHERE revoked_at IS NULL AND expires_at > CURRENT_TIMESTAMP) AS trusted_devices
  `;
  return res.status(200).json({
    checks: result.rows[0],
    generatedAt: new Date().toISOString(),
  });
}

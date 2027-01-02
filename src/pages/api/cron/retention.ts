import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { safeSecretEqual } from '@/lib/security';
import { recordBackgroundJob } from '@/lib/backgroundJobs';

async function deleteOlder(table: string, dateColumn: string, days: number) {
  const result = await sql.query(
    `DELETE FROM ${table}
     WHERE ${dateColumn} < CURRENT_TIMESTAMP - ($1::int || ' days')::interval
     RETURNING 1`,
    [days]
  );
  return result.rows.length;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!['GET', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const outcome = await recordBackgroundJob('retention-cleanup', async () => {
    const policies = await sql`
      SELECT key, retention_days
      FROM data_retention_policies
      WHERE enabled = true
    `;
    const deleted: Record<string, number> = {};
    for (const policy of policies.rows) {
      const days = Number(policy.retention_days);
      if (policy.key === 'staff_chat') {
        deleted.staff_chat = await deleteOlder('staff_chat_messages', 'created_at', days);
      } else if (policy.key === 'admin_audit') {
        deleted.admin_audit = await deleteOlder('admin_audit_logs', 'created_at', days);
      } else if (policy.key === 'sessions') {
        deleted.sessions = await deleteOlder('sessions', 'expires_at', days);
      } else if (policy.key === 'notifications') {
        deleted.notifications = await deleteOlder('notifications', 'created_at', days);
      } else if (policy.key === 'support_tickets') {
        const result = await sql`
          DELETE FROM support_tickets
          WHERE COALESCE(closed_at, resolved_at) IS NOT NULL
            AND COALESCE(closed_at, resolved_at) < CURRENT_TIMESTAMP - (${days}::int || ' days')::interval
            AND status IN ('closed', 'resolved')
          RETURNING 1
        `;
        deleted.support_tickets = result.rows.length;
      }
    }
    return {
      processed: Object.values(deleted).reduce((sum, count) => sum + count, 0),
      metadata: { deleted },
    };
  });
  return res.status(200).json({ processed: outcome.processed || 0, deleted: outcome.metadata?.deleted || {} });
}

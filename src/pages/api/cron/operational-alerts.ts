import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { safeSecretEqual } from '@/lib/security';
import { recordBackgroundJob } from '@/lib/backgroundJobs';

async function upsertAlert(
  alertType: string,
  severity: string,
  title: string,
  description: string,
  dedupeKey: string
) {
  await sql`
    INSERT INTO operational_alerts (alert_type, severity, title, description, dedupe_key)
    VALUES (${alertType}, ${severity}, ${title}, ${description}, ${dedupeKey})
    ON CONFLICT (dedupe_key) DO UPDATE SET
      severity = EXCLUDED.severity,
      description = EXCLUDED.description,
      resolved_at = NULL,
      resolved_by = NULL
  `;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  if (!['GET', 'POST'].includes(req.method || '')) {
    res.setHeader('Allow', ['GET', 'POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const outcome = await recordBackgroundJob('operational-alerts', async () => {
    let created = 0;
    const jobFailures = await sql`
      SELECT job_name, COUNT(*)::int AS failures, MAX(started_at) AS latest
      FROM background_job_runs
      WHERE status = 'failed' AND started_at > CURRENT_TIMESTAMP - INTERVAL '24 hours'
      GROUP BY job_name
    `;
    for (const job of jobFailures.rows) {
      await upsertAlert(
        'background_job_failed',
        'high',
        `${job.job_name} failed`,
        `${job.failures} failed run(s) in the last 24 hours.`,
        `job-failure:${job.job_name}:${new Date(job.latest).toISOString().slice(0, 10)}`
      );
      created += 1;
    }

    const metrics = await sql`
      SELECT
        (SELECT COUNT(*)::int FROM payouts WHERE status = 'failed') AS failed_payouts,
        (SELECT COUNT(*)::int FROM email_queue WHERE status = 'failed') AS failed_emails,
        (SELECT COUNT(*)::int FROM support_tickets WHERE sla_due_at < CURRENT_TIMESTAMP AND status NOT IN ('resolved','closed')) AS sla_breaches,
        (SELECT COUNT(*)::int FROM staff_security_events WHERE severity IN ('high','critical') AND resolved_at IS NULL) AS security_events
    `;
    const counts = metrics.rows[0];
    for (const [key, title, severity, count] of [
      ['failed_payouts', 'Supplier payout failures', 'critical', Number(counts.failed_payouts || 0)],
      ['failed_emails', 'Failed email queue items', 'high', Number(counts.failed_emails || 0)],
      ['sla_breaches', 'Support SLA breaches', 'high', Number(counts.sla_breaches || 0)],
      ['security_events', 'Unresolved security events', 'critical', Number(counts.security_events || 0)],
    ] as const) {
      if (count > 0) {
        await upsertAlert(
          key,
          severity,
          title,
          `${count} item(s) currently require attention.`,
          `metric:${key}`
        );
        created += 1;
      } else {
        await sql`
          UPDATE operational_alerts
          SET resolved_at = CURRENT_TIMESTAMP
          WHERE alert_type = ${key} AND resolved_at IS NULL
        `;
      }
    }
    return { processed: created };
  });
  return res.status(200).json({ processed: outcome.processed || 0 });
}

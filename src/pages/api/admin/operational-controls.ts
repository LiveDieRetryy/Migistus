import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';

const POLICIES = ['staff_chat', 'admin_audit', 'sessions', 'notifications', 'support_tickets'];

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }

  if (req.method === 'GET') {
    const [policies, checks, alerts] = await Promise.all([
      sql`SELECT * FROM data_retention_policies ORDER BY key`,
      sql`
        SELECT DISTINCT ON (check_type)
          check_type, label, status, details, checked_at
        FROM system_operational_checks
        ORDER BY check_type, checked_at DESC
      `,
      sql`
        SELECT *
        FROM operational_alerts
        WHERE resolved_at IS NULL
        ORDER BY
          CASE severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'warning' THEN 2 ELSE 3 END,
          created_at DESC
        LIMIT 100
      `,
    ]);
    return res.status(200).json({
      policies: policies.rows,
      checks: checks.rows,
      alerts: alerts.rows,
    });
  }

  if (req.method === 'POST') {
    if (req.body?.action === 'record-check') {
      const checkType = String(req.body.checkType || '');
      const label = String(req.body.label || '').trim();
      const status = String(req.body.status || '');
      if (!checkType || !label || !['ok', 'warning', 'failed'].includes(status)) {
        return res.status(400).json({ error: 'Valid check details are required' });
      }
      const result = await sql`
        INSERT INTO system_operational_checks (check_type, label, status, details, checked_by)
        VALUES (
          ${checkType},
          ${label},
          ${status},
          ${JSON.stringify(req.body.details || {})},
          ${session.userId}
        )
        RETURNING *
      `;
      return res.status(201).json({ check: result.rows[0] });
    }

    if (req.body?.action === 'resolve-alert') {
      const id = Number(req.body.id);
      if (!Number.isInteger(id)) return res.status(400).json({ error: 'Alert ID required' });
      const result = await sql`
        UPDATE operational_alerts
        SET resolved_at = CURRENT_TIMESTAMP, resolved_by = ${session.userId}
        WHERE id = ${id} AND resolved_at IS NULL
        RETURNING *
      `;
      return res.status(200).json({ alert: result.rows[0] || null });
    }

    const key = String(req.body?.key || '');
    const retentionDays = Number(req.body?.retentionDays);
    if (!POLICIES.includes(key) || !Number.isInteger(retentionDays) || retentionDays < 1 || retentionDays > 3650) {
      return res.status(400).json({ error: 'Valid retention policy and duration are required' });
    }
    await sql`
      UPDATE data_retention_policies
      SET retention_days = ${retentionDays},
          enabled = ${req.body?.enabled !== false},
          updated_by = ${session.userId},
          updated_at = CURRENT_TIMESTAMP
      WHERE key = ${key}
    `;
    return res.status(200).json({ success: true });
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}

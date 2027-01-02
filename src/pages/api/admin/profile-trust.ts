import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  if (req.method === 'GET') {
    const reports = await sql`
      SELECT
        r.*,
        reporter.username AS reporter_name,
        reviewer.username AS reviewer_name
      FROM profile_reports r
      LEFT JOIN users reporter ON reporter.id = r.reporter_id
      LEFT JOIN users reviewer ON reviewer.id = r.reviewed_by
      ORDER BY
        CASE r.status WHEN 'pending' THEN 0 WHEN 'appealed' THEN 1 WHEN 'investigating' THEN 2 ELSE 3 END,
        CASE r.severity WHEN 'critical' THEN 0 WHEN 'high' THEN 1 WHEN 'medium' THEN 2 ELSE 3 END,
        r.created_at DESC
      LIMIT 300
    `;
    const appeals = await sql`
      SELECT a.*, u.username AS submitter_name
      FROM profile_report_appeals a
      JOIN users u ON u.id = a.submitted_by
      ORDER BY a.created_at DESC
      LIMIT 100
    `;
    return res.status(200).json({ reports: reports.rows, appeals: appeals.rows });
  }
  if (req.method !== 'PATCH') {
    res.setHeader('Allow', ['GET', 'PATCH']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (req.body.appealId) {
    const appealId = Number(req.body.appealId);
    const appealStatus = String(req.body.appealStatus);
    if (!Number.isInteger(appealId) || !['accepted', 'rejected'].includes(appealStatus)) {
      return res.status(400).json({ error: 'Invalid appeal update' });
    }
    const appeal = await sql`
      UPDATE profile_report_appeals
      SET status = ${appealStatus},
          reviewed_by = ${session.userId},
          reviewer_notes = ${String(req.body.notes || '').slice(0, 5000)},
          reviewed_at = CURRENT_TIMESTAMP
      WHERE id = ${appealId}
      RETURNING *
    `;
    if (!appeal.rows[0]) return res.status(404).json({ error: 'Appeal not found' });
    await sql`
      UPDATE profile_reports
      SET status = ${appealStatus === 'accepted' ? 'dismissed' : 'resolved'}
      WHERE id = ${appeal.rows[0].report_id}
    `;
    return res.status(200).json({ appeal: appeal.rows[0] });
  }
  const reportId = Number(req.body.reportId);
  const status = String(req.body.status);
  if (!Number.isInteger(reportId) || !['investigating', 'resolved', 'dismissed'].includes(status)) {
    return res.status(400).json({ error: 'Invalid report update' });
  }
  const result = await sql`
    UPDATE profile_reports
    SET
      status = ${status},
      reviewed_by = ${session.userId},
      reviewed_at = CURRENT_TIMESTAMP,
      resolved_at = CASE WHEN ${status} IN ('resolved', 'dismissed') THEN CURRENT_TIMESTAMP ELSE NULL END,
      reviewer_notes = ${String(req.body.notes || '').slice(0, 5000)},
      action_taken = ${String(req.body.actionTaken || '').slice(0, 120)}
    WHERE id = ${reportId}
    RETURNING *
  `;
  return result.rows[0]
    ? res.status(200).json({ report: result.rows[0] })
    : res.status(404).json({ error: 'Report not found' });
}

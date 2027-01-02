import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await requireAdmin(req, res);
  if (!session) return;
  const sinceDays = Math.min(Math.max(Number(req.query.days || 30), 1), 365);

  const result = await sql.query(
    `SELECT
      u.id, u.username, COALESCE(sp.role, 'super_admin') AS role,
      COUNT(DISTINCT t.id)::int AS assigned_tickets,
      COUNT(DISTINCT t.id) FILTER (WHERE t.status IN ('resolved','closed'))::int AS resolved_tickets,
      ROUND(AVG(EXTRACT(EPOCH FROM (t.first_response_at - t.created_at)) / 60)
        FILTER (WHERE t.first_response_at IS NOT NULL))::int AS avg_first_response_minutes,
      COUNT(DISTINCT sm.id) FILTER (WHERE sm.author_type = 'staff' AND sm.is_internal = false)::int AS replies,
      COUNT(DISTINCT a.id) FILTER (WHERE a.approved_by = u.id)::int AS approvals_decided,
      COUNT(DISTINCT log.id)::int AS audited_actions
    FROM users u
    LEFT JOIN staff_profiles sp ON sp.user_id = u.id
    LEFT JOIN support_tickets t ON t.assigned_to = u.id AND t.created_at > CURRENT_TIMESTAMP - ($1 || ' days')::interval
    LEFT JOIN support_messages sm ON sm.author_id = u.id AND sm.created_at > CURRENT_TIMESTAMP - ($1 || ' days')::interval
    LEFT JOIN admin_approval_requests a ON a.approved_by = u.id AND a.decided_at > CURRENT_TIMESTAMP - ($1 || ' days')::interval
    LEFT JOIN admin_audit_logs log ON log.admin_id = u.id AND log.created_at > CURRENT_TIMESTAMP - ($1 || ' days')::interval
    WHERE u.tier = 'Admin'
      AND (sp.user_id IS NULL OR sp.active = true)
    GROUP BY u.id, sp.role
    ORDER BY u.username`,
    [String(sinceDays)]
  );
  return res.status(200).json({ staff: result.rows, days: sinceDays });
}

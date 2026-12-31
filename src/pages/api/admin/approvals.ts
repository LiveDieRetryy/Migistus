import type { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest, requireAdmin } from '@/lib/session';
import { getClientIp } from '@/lib/rateLimit';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Admin') {
    return res.status(401).json({ error: 'Admin authentication required' });
  }

  if (req.method === 'GET') {
    const result = await sql`
      SELECT a.*, requester.username AS requested_by_name, approver.username AS approved_by_name
      FROM admin_approval_requests a
      JOIN users requester ON requester.id = a.requested_by
      LEFT JOIN users approver ON approver.id = a.approved_by
      WHERE (
        ${session.staffRole || 'super_admin'} = 'super_admin'
        OR a.requested_by = ${session.userId}
      )
      ORDER BY a.created_at DESC
      LIMIT 200
    `;
    return res.status(200).json({ approvals: result.rows });
  }

  if (req.method === 'POST') {
    if (req.body?.decision) {
      const approver = await requireAdmin(req, res);
      if (!approver
        || (approver.staffRole || 'super_admin') !== 'super_admin'
        || !isMasterAdminEmail(approver.email)) {
        if (approver) res.status(403).json({ error: 'Only the Master Admin can decide approval requests' });
        return;
      }
      const id = String(req.body.id || '');
      const decision = String(req.body.decision);
      if (!['approved', 'rejected'].includes(decision) || !id) {
        return res.status(400).json({ error: 'Valid request ID and decision are required' });
      }
      const result = await sql`
        UPDATE admin_approval_requests
        SET status = ${decision},
          approved_by = ${decision === 'approved' ? session.userId : null},
          decided_at = CURRENT_TIMESTAMP
        WHERE id = ${id}::uuid
          AND status = 'pending'
          AND expires_at > CURRENT_TIMESTAMP
          AND requested_by <> ${session.userId}
        RETURNING *
      `;
      if (!result.rows[0]) {
        return res.status(409).json({ error: 'Approval request is unavailable or cannot be self-approved' });
      }
      await sql`
        INSERT INTO staff_security_events (user_id, event_type, severity, details, ip_address, user_agent)
        VALUES (
          ${session.userId},
          ${`approval_${decision}`},
          ${decision === 'rejected' ? 'info' : 'high'},
          ${JSON.stringify({ requestId: id, action: result.rows[0].action })},
          ${getClientIp(req)},
          ${String(req.headers['user-agent'] || '')}
        )
      `;
      return res.status(200).json({ approval: result.rows[0] });
    }

    const action = String(req.body?.action || '').trim();
    const reason = String(req.body?.reason || '').trim();
    if (!action || reason.length < 10) {
      return res.status(400).json({ error: 'Action and a reason of at least 10 characters are required' });
    }
    const id = randomUUID();
    const result = await sql`
      INSERT INTO admin_approval_requests (
        id, requested_by, action, target_type, target_id, request_details, reason, expires_at
      )
      VALUES (
        ${id}::uuid,
        ${session.userId},
        ${action},
        ${req.body?.targetType || null},
        ${String(req.body?.targetId || '') || null},
        ${JSON.stringify(req.body?.details || {})},
        ${reason},
        CURRENT_TIMESTAMP + INTERVAL '24 hours'
      )
      RETURNING *
    `;
    return res.status(201).json({ approval: result.rows[0] });
  }

  res.setHeader('Allow', ['GET', 'POST']);
  return res.status(405).json({ error: 'Method not allowed' });
}

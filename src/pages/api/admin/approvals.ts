import type { NextApiRequest, NextApiResponse } from 'next';
import { randomUUID } from 'crypto';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';
import { getClientIp } from '@/lib/rateLimit';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Admin') {
    return res.status(401).json({ error: 'Admin authentication required' });
  }
  if (!session.staffRole) {
    return res.status(403).json({ error: 'Staff role required' });
  }
  if (session.passwordResetRequired || session.staffProvisional) {
    return res.status(403).json({ error: 'Complete first-login password setup before staff access' });
  }

  if (req.method === 'GET') {
    const result = await sql`
      SELECT a.*, requester.username AS requested_by_name, approver.username AS approved_by_name
      FROM admin_approval_requests a
      JOIN users requester ON requester.id = a.requested_by
      LEFT JOIN users approver ON approver.id = a.approved_by
      WHERE (
        ${session.staffRole} = 'super_admin'
        OR a.requested_by = ${session.userId}
        OR EXISTS (
          SELECT 1
          FROM staff_profiles requester_profile
          WHERE requester_profile.user_id = a.requested_by
            AND requester_profile.supervisor_id = ${session.userId}
        )
      )
      ORDER BY a.created_at DESC
      LIMIT 200
    `;
    return res.status(200).json({ approvals: result.rows });
  }

  if (req.method === 'POST') {
    if (req.body?.decision) {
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
          AND (
            ${isMasterAdminEmail(session.email)}
            OR requested_by IN (
              SELECT user_id
              FROM staff_profiles
              WHERE supervisor_id = ${session.userId}
            )
          )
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

import { randomUUID } from 'crypto';
import { sql } from '@vercel/postgres';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { Session } from '@/lib/session';

export async function requireStaffApproval(
  req: NextApiRequest,
  res: NextApiResponse,
  session: Session,
  action: string,
  targetType: string,
  targetId: string | number,
  details: Record<string, unknown>
): Promise<boolean> {
  if ((session.staffRole || 'super_admin') === 'super_admin') return true;

  const normalizedTarget = String(targetId);
  const approved = await sql`
    UPDATE admin_approval_requests
    SET status = 'used', decided_at = CURRENT_TIMESTAMP
    WHERE id = (
      SELECT id
      FROM admin_approval_requests
      WHERE requested_by = ${session.userId}
        AND action = ${action}
        AND target_type = ${targetType}
        AND target_id = ${normalizedTarget}
        AND request_details = ${JSON.stringify(details)}::jsonb
        AND status = 'approved'
        AND expires_at > CURRENT_TIMESTAMP
      ORDER BY decided_at DESC
      LIMIT 1
      FOR UPDATE
    )
    RETURNING id, approved_by
  `;
  if (approved.rows[0]) return true;

  const reason = String(req.body?.confirmationReason || req.body?.reason || '').trim();
  if (reason.length < 10) {
    res.status(400).json({
      error: 'A reason of at least 10 characters is required for this critical action',
      code: 'CRITICAL_REASON_REQUIRED',
    });
    return false;
  }

  const existing = await sql`
    SELECT id, created_at
    FROM admin_approval_requests
    WHERE requested_by = ${session.userId}
      AND action = ${action}
      AND target_type = ${targetType}
      AND target_id = ${normalizedTarget}
      AND status = 'pending'
      AND expires_at > CURRENT_TIMESTAMP
    ORDER BY created_at DESC
    LIMIT 1
  `;
  if (existing.rows[0]) {
    res.status(202).json({
      approvalRequired: true,
      approvalId: existing.rows[0].id,
      message: 'Approval is already pending with the Super Admin',
    });
    return false;
  }

  const id = randomUUID();
  await sql`
    INSERT INTO admin_approval_requests (
      id, requested_by, action, target_type, target_id, request_details, reason, expires_at
    )
    VALUES (
      ${id}::uuid,
      ${session.userId},
      ${action},
      ${targetType},
      ${normalizedTarget},
      ${JSON.stringify(details)},
      ${reason},
      CURRENT_TIMESTAMP + INTERVAL '24 hours'
    )
  `;
  res.status(202).json({
    approvalRequired: true,
    approvalId: id,
    message: 'Critical action submitted for Super Admin approval. Retry it after approval.',
  });
  return false;
}

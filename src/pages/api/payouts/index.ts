import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest, requireAdmin } from '@/lib/session';
import { requireStaffApproval } from '@/lib/staffApprovals';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await getSessionFromRequest(req);
  if (!session) return res.status(401).json({ error: 'Unauthorized' });

  if (req.method === 'GET') {
    if (session.tier === 'Supplier') {
      const result = await sql`
        SELECT p.*, o.order_number, oi.product_name, oi.quantity
        FROM payouts p
        LEFT JOIN orders o ON o.id = p.order_id
        LEFT JOIN order_items oi ON oi.id = p.order_item_id
        WHERE p.supplier_id = ${session.userId}
        ORDER BY p.created_at DESC
        LIMIT 200
      `;
      return res.status(200).json({ payouts: result.rows });
    }
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const result = status
      ? await sql`
          SELECT p.*, o.order_number, o.delivered_at, sp.company_name,
                 oi.product_name, oi.quantity, u.email AS supplier_email
          FROM payouts p
          LEFT JOIN orders o ON o.id = p.order_id
          LEFT JOIN order_items oi ON oi.id = p.order_item_id
          LEFT JOIN supplier_profiles sp ON sp.user_id = p.supplier_id
          LEFT JOIN users u ON u.id = p.supplier_id
          WHERE p.status = ${status}
          ORDER BY p.eligible_at NULLS LAST, p.created_at DESC
          LIMIT 500
        `
      : await sql`
          SELECT p.*, o.order_number, o.delivered_at, sp.company_name,
                 oi.product_name, oi.quantity, u.email AS supplier_email
          FROM payouts p
          LEFT JOIN orders o ON o.id = p.order_id
          LEFT JOIN order_items oi ON oi.id = p.order_item_id
          LEFT JOIN supplier_profiles sp ON sp.user_id = p.supplier_id
          LEFT JOIN users u ON u.id = p.supplier_id
          ORDER BY p.eligible_at NULLS LAST, p.created_at DESC
          LIMIT 500
        `;
    return res.status(200).json({ payouts: result.rows });
  }

  if (req.method === 'PUT') {
    const admin = await requireAdmin(req, res);
    if (!admin) return;
    const payoutId = Number(req.body.payoutId);
    const action = String(req.body.action || '');
    const reason = String(req.body.reason || '').trim();
    if (!Number.isInteger(payoutId) || !['hold', 'release-hold', 'retry'].includes(action)) {
      return res.status(400).json({ error: 'Invalid payout action' });
    }
    if (action === 'hold' && !reason) {
      return res.status(400).json({ error: 'Hold reason is required' });
    }
    if (!await requireStaffApproval(
      req,
      res,
      admin,
      `payout_${action}`,
      'payout',
      payoutId,
      { action, reason }
    )) return;
    const result = action === 'retry'
      ? await sql`
          UPDATE payouts
          SET status = 'pending',
              hold_reason = NULL,
              retry_count = COALESCE(retry_count, 0) + 1,
              failed_at = NULL,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = ${payoutId} AND status = 'failed'
          RETURNING *
        `
      : await sql`
      UPDATE payouts
      SET status = ${action === 'hold' ? 'held' : 'pending'},
          hold_reason = ${action === 'hold' ? reason : null},
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ${payoutId} AND status NOT IN ('completed', 'processing')
      RETURNING *
    `;
    if (!result.rows[0]) return res.status(409).json({ error: 'Payout cannot be modified in its current state' });
    return res.status(200).json({ payout: result.rows[0] });
  }

  res.setHeader('Allow', ['GET', 'PUT']);
  return res.status(405).json({ error: 'Method not allowed' });
}

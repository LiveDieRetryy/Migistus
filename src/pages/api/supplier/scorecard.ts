import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Supplier') {
    return res.status(403).json({ error: 'Supplier access required' });
  }

  const result = await sql`
    SELECT
      (
        SELECT COUNT(*)::int FROM products
        WHERE submitted_by = ${session.userId}
          AND (status = 'active' OR stage = 'community-drops')
      ) AS active_products,
      (
        SELECT COUNT(DISTINCT oi.order_id)::int
        FROM order_items oi
        JOIN products p ON p.id = oi.product_id
        WHERE p.submitted_by = ${session.userId}
      ) AS total_orders,
      (
        SELECT COUNT(DISTINCT oi.order_id)::int
        FROM order_items oi
        JOIN products p ON p.id = oi.product_id
        JOIN orders o ON o.id = oi.order_id
        WHERE p.submitted_by = ${session.userId} AND o.status = 'delivered'
      ) AS delivered_orders,
      (
        SELECT COALESCE(SUM(net_amount), 0)::float
        FROM payouts
        WHERE supplier_id = ${session.userId} AND status = 'completed'
      ) AS paid_revenue,
      (
        SELECT COALESCE(SUM(net_amount), 0)::float
        FROM payouts
        WHERE supplier_id = ${session.userId}
          AND status IN ('pending', 'processing', 'held')
      ) AS pending_revenue,
      (
        SELECT COUNT(*)::int
        FROM refunds r
        JOIN order_items oi ON oi.id = r.order_item_id
        JOIN products p ON p.id = oi.product_id
        WHERE p.submitted_by = ${session.userId} AND r.status = 'pending'
      ) AS pending_refunds,
      (
        SELECT COUNT(*)::int
        FROM supplier_document_requests
        WHERE supplier_user_id = ${session.userId}
          AND status IN ('requested', 'submitted')
      ) AS document_alerts
  `;
  const row = result.rows[0] || {};
  const totalOrders = Number(row.total_orders || 0);
  const deliveredOrders = Number(row.delivered_orders || 0);
  const fulfillmentRate = totalOrders > 0 ? deliveredOrders / totalOrders : 1;
  const compliancePenalty = Math.min(Number(row.document_alerts || 0) * 0.1, 0.4);
  const refundPenalty = Math.min(Number(row.pending_refunds || 0) * 0.05, 0.2);
  const score = Math.max(0, Math.min(100, Math.round(
    (fulfillmentRate * 70) + 20 - (compliancePenalty * 100) - (refundPenalty * 100) + 10
  )));

  return res.status(200).json({
    scorecard: {
      score,
      grade: score >= 90 ? 'A' : score >= 80 ? 'B' : score >= 70 ? 'C' : 'Needs attention',
      fulfillmentRate,
      ...row,
    },
  });
}

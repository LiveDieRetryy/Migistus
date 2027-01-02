import { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const result = await sql`
    SELECT
      (SELECT COUNT(*)::int FROM supplier_applications WHERE status IN ('pending', 'revision-requested')) AS supplier_applications,
      (SELECT COUNT(*)::int FROM products WHERE status IN ('pending', 'pending-review')) AS product_reviews,
      (SELECT COUNT(*)::int FROM supplier_document_requests WHERE status = 'submitted') AS document_reviews,
      (SELECT COUNT(*)::int FROM refunds WHERE status = 'pending') AS refunds,
      (SELECT COUNT(*)::int FROM reports WHERE status = 'pending') AS reports,
      (SELECT COUNT(*)::int FROM email_queue WHERE status = 'failed') AS failed_emails,
      (SELECT COUNT(*)::int FROM supplier_profiles WHERE is_verified = true AND is_active = false) AS suspended_suppliers,
      (SELECT COUNT(*)::int FROM payouts WHERE status IN ('held', 'failed')) AS payout_exceptions
      ,(SELECT COUNT(*)::int FROM support_tickets WHERE status IN ('open', 'waiting-on-staff')) AS support_tickets
      ,(SELECT COUNT(*)::int FROM support_tickets WHERE sla_due_at < CURRENT_TIMESTAMP AND status NOT IN ('resolved','closed')) AS sla_breaches
  `;
  const recent = await sql`
    (
      SELECT 'supplier-application' AS kind, a.id::text AS reference_id,
        a.company_name AS title, a.status, a.submitted_at AS created_at,
        '/kingdom/suppliers' AS href
      FROM supplier_applications a
      WHERE a.status IN ('pending', 'revision-requested')
      ORDER BY a.submitted_at
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'support', s.id::text, s.ticket_number || ': ' || s.subject, s.status, s.created_at,
        '/kingdom/support'
      FROM support_tickets s
      WHERE s.status IN ('open', 'waiting-on-staff')
      ORDER BY s.created_at
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'product-review', p.id::text, p.name, p.status, p.created_at,
        '/kingdom/supplier-products'
      FROM products p
      WHERE p.status IN ('pending', 'pending-review')
      ORDER BY p.created_at
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'refund', r.id::text, 'Refund request $' || r.amount, r.status, r.requested_at,
        '/kingdom/refunds'
      FROM refunds r
      WHERE r.status = 'pending'
      ORDER BY r.requested_at
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'report', r.id::text, COALESCE(r.reason, 'Member report'), r.status, r.created_at,
        '/moderation'
      FROM reports r
      WHERE r.status = 'pending'
      ORDER BY r.created_at
      LIMIT 10
    )
    UNION ALL
    (
      SELECT 'document', d.id::text, d.title, d.status, d.updated_at,
        '/kingdom/suppliers'
      FROM supplier_document_requests d
      WHERE d.status = 'submitted'
      ORDER BY d.updated_at
      LIMIT 10
    )
    ORDER BY created_at ASC
    LIMIT 30
  `;

  const counts = result.rows[0];
  const role = session.staffRole || 'super_admin';
  const roleCounts: Record<string, string[]> = {
    support: ['support_tickets', 'reports'],
    supplier_reviewer: ['supplier_applications', 'product_reviews', 'document_reviews', 'suspended_suppliers', 'support_tickets'],
    operations: ['supplier_applications', 'product_reviews', 'document_reviews', 'reports', 'suspended_suppliers', 'support_tickets'],
    finance: ['refunds', 'payout_exceptions', 'support_tickets'],
    marketing: ['failed_emails', 'support_tickets'],
  };
  const roleKinds: Record<string, string[]> = {
    support: ['support', 'report'],
    supplier_reviewer: ['supplier-application', 'product-review', 'document', 'support'],
    operations: ['supplier-application', 'product-review', 'document', 'report', 'support'],
    finance: ['refund', 'support'],
    marketing: ['support'],
  };
  const visibleCounts = role === 'super_admin'
    ? counts
    : Object.fromEntries(
        Object.entries(counts).filter(([key]) => roleCounts[role]?.includes(key))
      );
  const visibleQueue = role === 'super_admin'
    ? recent.rows
    : recent.rows.filter((item) => roleKinds[role]?.includes(String(item.kind)));
  const now = Date.now();
  return res.status(200).json({
    counts: visibleCounts,
    queue: visibleQueue.map((item) => ({
      ...item,
      overdue: now - new Date(item.created_at).getTime() > 72 * 60 * 60 * 1000,
      ageHours: Math.max(0, Math.floor((now - new Date(item.created_at).getTime()) / 3600000)),
    })),
  });
}

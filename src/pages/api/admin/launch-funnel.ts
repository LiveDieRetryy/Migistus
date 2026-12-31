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
      p.id,
      p.name,
      p.slug,
      COUNT(*) FILTER (WHERE e.event_type = 'view')::int AS views,
      COUNT(*) FILTER (WHERE e.event_type = 'vote')::int AS votes,
      COUNT(*) FILTER (WHERE e.event_type = 'pledge')::int AS pledges,
      COUNT(*) FILTER (WHERE e.event_type = 'checkout')::int AS checkouts,
      COUNT(*) FILTER (WHERE e.event_type = 'purchase')::int AS purchases
    FROM products p
    LEFT JOIN launch_funnel_events e ON e.product_id = p.id
    GROUP BY p.id
    ORDER BY views DESC, p.created_at DESC
    LIMIT 100
  `;
  return res.status(200).json({
    products: result.rows.map((row) => ({
      ...row,
      voteRate: Number(row.views) > 0 ? Number(row.votes) / Number(row.views) : 0,
      pledgeRate: Number(row.votes) > 0 ? Number(row.pledges) / Number(row.votes) : 0,
      checkoutRate: Number(row.pledges) > 0 ? Number(row.checkouts) / Number(row.pledges) : 0,
      purchaseRate: Number(row.checkouts) > 0 ? Number(row.purchases) / Number(row.checkouts) : 0,
    })),
  });
}

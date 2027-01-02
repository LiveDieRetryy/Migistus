import type { NextApiRequest, NextApiResponse } from 'next';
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
    SELECT *
    FROM background_job_runs
    ORDER BY started_at DESC
    LIMIT 200
  `;
  const latest = await sql`
    SELECT DISTINCT ON (job_name)
      job_name, status, started_at, completed_at, duration_ms, processed_count, error_message
    FROM background_job_runs
    ORDER BY job_name, started_at DESC
  `;
  return res.status(200).json({ runs: result.rows, latest: latest.rows });
}

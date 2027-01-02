import type { NextApiRequest, NextApiResponse } from 'next';
import { recordBackgroundJob } from '@/lib/backgroundJobs';
import { getCronBatch, CronBatch } from '@/lib/cronBatches';
import { safeSecretEqual } from '@/lib/security';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!safeSecretEqual(req.headers.authorization, `Bearer ${process.env.CRON_SECRET || ''}`)) {
    return res.status(401).json({ error: 'Unauthorized' });
  }
  const batch = String(req.query.batch || '');
  if (batch !== 'morning' && batch !== 'maintenance') {
    return res.status(400).json({ error: 'Invalid cron batch' });
  }
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  const protocol = String(req.headers['x-forwarded-proto'] || 'https').split(',')[0];
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || `${protocol}://${host}`;
  if (!host && !process.env.NEXT_PUBLIC_APP_URL && !process.env.APP_URL) {
    return res.status(500).json({ error: 'Cron base URL is unavailable' });
  }
  const jobs = getCronBatch(batch as CronBatch);
  const outcome = await recordBackgroundJob(`cron-daily-${batch}`, async () => {
    const results = await Promise.all(jobs.map(async (path) => {
      const response = await fetch(new URL(path, baseUrl), {
        headers: {
          Authorization: req.headers.authorization as string,
          'User-Agent': 'MIGISTUS daily cron dispatcher',
        },
      });
      return {
        path,
        ok: response.ok,
        status: response.status,
        body: response.ok ? undefined : (await response.text()).slice(0, 500),
      };
    }));
    return {
      processed: results.filter((result) => result.ok).length,
      metadata: { batch, jobs, results },
    };
  });
  const results = (outcome.metadata?.results || []) as Array<{ ok: boolean }>;
  return res.status(results.every((result) => result.ok) ? 200 : 207).json({
    batch,
    processed: outcome.processed || 0,
    results: outcome.metadata?.results || [],
  });
}

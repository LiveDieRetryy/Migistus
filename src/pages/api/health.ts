import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { getSessionFromRequest } from '@/lib/session';

type CheckStatus = 'ok' | 'degraded' | 'unavailable';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const session = await getSessionFromRequest(req);
  const isAdmin = session?.tier === 'Admin';
  const checks: Record<string, CheckStatus> = {
    database: 'unavailable',
    stripe: process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET ? 'ok' : 'unavailable',
    smtp: process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS ? 'ok' : 'unavailable',
    payout: process.env.PAYOUT_PROCESSOR_URL && process.env.PAYOUT_PROCESSOR_KEY ? 'ok' : 'unavailable',
    blob: process.env.BLOB_READ_WRITE_TOKEN ? 'ok' : 'unavailable',
    sentry: process.env.NEXT_PUBLIC_SENTRY_DSN ? 'ok' : 'degraded',
    cron: process.env.CRON_SECRET ? 'ok' : 'unavailable',
  };
  let migration = 'unknown';

  try {
    await sql`SELECT 1`;
    checks.database = 'ok';

    if (isAdmin) {
      const result = await sql`
        SELECT filename
        FROM schema_migrations
        ORDER BY filename DESC
        LIMIT 1
      `;
      migration = result.rows[0]?.filename || 'base-schema-only';
    }
  } catch (error) {
    console.error('Health database check failed:', error);
    checks.database = 'unavailable';
  }

  const degraded = isAdmin
    ? Object.values(checks).some((status) => status !== 'ok')
    : checks.database !== 'ok';
  const status = checks.database === 'unavailable' ? 503 : degraded ? 200 : 200;

  return res.status(status).json({
    status: checks.database === 'unavailable' ? 'unhealthy' : degraded ? 'degraded' : 'healthy',
    timestamp: new Date().toISOString(),
    environment: process.env.VERCEL_ENV || process.env.NODE_ENV,
    ...(isAdmin
      ? {
          release: process.env.VERCEL_GIT_COMMIT_SHA || process.env.SENTRY_RELEASE || 'local',
          migration,
          checks,
        }
      : {
          checks: {
            database: checks.database,
          },
        }),
  });
}

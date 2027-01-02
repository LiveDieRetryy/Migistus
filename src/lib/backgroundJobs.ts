import { sql } from '@vercel/postgres';

export async function recordBackgroundJob(
  jobName: string,
  run: () => Promise<{ processed?: number; metadata?: Record<string, unknown> }>
) {
  const startedAt = Date.now();
  const started = await sql`
    INSERT INTO background_job_runs (job_name, status)
    VALUES (${jobName}, 'running')
    RETURNING id
  `;
  const id = Number(started.rows[0].id);
  try {
    const result = await run();
    await sql`
      UPDATE background_job_runs
      SET status = 'completed',
          completed_at = CURRENT_TIMESTAMP,
          duration_ms = ${Date.now() - startedAt},
          processed_count = ${Number(result.processed || 0)},
          metadata = ${JSON.stringify(result.metadata || {})}
      WHERE id = ${id}
    `;
    return result;
  } catch (error) {
    await sql`
      UPDATE background_job_runs
      SET status = 'failed',
          completed_at = CURRENT_TIMESTAMP,
          duration_ms = ${Date.now() - startedAt},
          error_message = ${error instanceof Error ? error.message : 'Unknown background job failure'}
      WHERE id = ${id}
    `;
    throw error;
  }
}

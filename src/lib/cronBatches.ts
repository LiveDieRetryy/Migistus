export type CronBatch = 'morning' | 'maintenance';

const morningJobs = [
  '/api/cron/email-queue',
  '/api/cron/payouts',
  '/api/cron/checkout-recovery',
  '/api/cron/supplier-document-reminders',
  '/api/cron/operational-alerts',
  '/api/cron/guild-events',
];

export function getCronBatch(batch: CronBatch, dayOfWeek = new Date().getUTCDay()) {
  if (batch === 'morning') return [...morningJobs];
  const jobs: string[] = [];
  if (dayOfWeek === 5) jobs.push('/api/cron/lifecycle');
  if (dayOfWeek === 0) jobs.push('/api/cron/retention');
  return jobs;
}

import assert from 'node:assert/strict';
import test from 'node:test';
import { getCronBatch } from '../src/lib/cronBatches';

test('Hobby cron morning batch includes daily operational jobs once', () => {
  const jobs = getCronBatch('morning');
  assert.equal(new Set(jobs).size, jobs.length);
  assert.ok(jobs.includes('/api/cron/guild-events'));
  assert.ok(jobs.includes('/api/cron/payouts'));
});

test('maintenance batch preserves weekly retention and Friday lifecycle', () => {
  assert.deepEqual(getCronBatch('maintenance', 5), ['/api/cron/lifecycle']);
  assert.deepEqual(getCronBatch('maintenance', 0), ['/api/cron/retention']);
  assert.deepEqual(getCronBatch('maintenance', 2), []);
});

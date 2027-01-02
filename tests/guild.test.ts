import assert from 'node:assert/strict';
import test from 'node:test';
import { guildRank } from '../src/lib/guild';

test('guild rank progression is earned from contribution points', () => {
  assert.deepEqual(guildRank(0), { name: 'Recruit', level: 1, next: 50, progress: 0 });
  assert.deepEqual(guildRank(50), { name: 'Initiate', level: 2, next: 150, progress: 0 });
  assert.equal(guildRank(100).progress, 50);
  assert.deepEqual(guildRank(1800), { name: 'Guild Guardian', level: 6, next: null, progress: 100 });
});

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_LIFECYCLE_CONFIG,
  processLifecycleTransitions,
  shouldAutoTransition,
} from '../src/utils/productLifecycle';

const friday = new Date('2026-01-09T12:00:00.000Z');

test('voting promotion requires seven days, the vote target, and Friday', () => {
  const baseProduct = {
    id: 1,
    name: 'Test product',
    votes: 50,
    stage: 'voting' as const,
    stageEnteredAt: '2026-01-01T12:00:00.000Z',
  };

  assert.equal(shouldAutoTransition(baseProduct, DEFAULT_LIFECYCLE_CONFIG, friday), true);
  assert.equal(
    shouldAutoTransition({ ...baseProduct, votes: 49 }, DEFAULT_LIFECYCLE_CONFIG, friday),
    false
  );
  assert.equal(
    shouldAutoTransition(baseProduct, DEFAULT_LIFECYCLE_CONFIG, new Date('2026-01-08T12:00:00.000Z')),
    false
  );
});

test('coming-soon only advances on Friday and completes as recently-completed', () => {
  const comingSoon = {
    id: 2,
    name: 'Queued product',
    votes: 100,
    stage: 'coming-soon' as const,
    stageEnteredAt: '2026-01-01T12:00:00.000Z',
  };

  assert.equal(
    processLifecycleTransitions([comingSoon], DEFAULT_LIFECYCLE_CONFIG, new Date('2026-01-08T12:00:00.000Z'))[0].stage,
    'coming-soon'
  );

  const live = processLifecycleTransitions([comingSoon], DEFAULT_LIFECYCLE_CONFIG, friday)[0];
  assert.equal(live.stage, 'community-drops');

  const completed = processLifecycleTransitions(
    [{
      ...live,
      stage: 'community-drops',
      stageEnteredAt: '2026-01-01T12:00:00.000Z',
    }],
    DEFAULT_LIFECYCLE_CONFIG,
    friday
  )[0];
  assert.equal(completed.stage, 'recently-completed');
});

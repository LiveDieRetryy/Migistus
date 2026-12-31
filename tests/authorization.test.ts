import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canActOnMessageRequest,
  canUseDirectTierChange,
  isConversationMember,
  toggleMessageReaction,
} from '../src/lib/authorization';

test('direct paid tier changes are never allowed', () => {
  assert.equal(canUseDirectTierChange('Initiate', null), true);
  assert.equal(canUseDirectTierChange('Guild', null), false);
  assert.equal(canUseDirectTierChange('Initiate', 'sub_active'), false);
});

test('message-request actions are limited to the non-initiating recipient', () => {
  assert.equal(canActOnMessageRequest(2, [1, 2], 1, 'pending'), true);
  assert.equal(canActOnMessageRequest(1, [1, 2], 1, 'pending'), false);
  assert.equal(canActOnMessageRequest(3, [1, 2], 1, 'pending'), false);
  assert.equal(canActOnMessageRequest(2, [1, 2], 1, 'accepted'), false);
});

test('conversation membership and reaction toggling preserve other users', () => {
  assert.equal(isConversationMember(2, 1, 2), true);
  assert.equal(isConversationMember(3, 1, 2), false);

  const reactions = toggleMessageReaction(
    [{ emoji: '👍', users: [2] }],
    2,
    '👍'
  );
  assert.deepEqual(reactions, []);

  const added = toggleMessageReaction([{ emoji: '👍', users: [1] }], 2, '👍');
  assert.deepEqual(added, [{ emoji: '👍', users: [1, 2] }]);
});

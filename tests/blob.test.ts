import assert from 'node:assert/strict';
import test from 'node:test';
import { isOwnedProfileBlobUrl } from '../src/lib/blob';

test('profile blob deletion only accepts the authenticated user prefix', () => {
  assert.equal(
    isOwnedProfileBlobUrl(
      'https://example.public.blob.vercel-storage.com/avatars/42_123.png',
      42,
      'avatars'
    ),
    true
  );
  assert.equal(
    isOwnedProfileBlobUrl(
      'https://example.public.blob.vercel-storage.com/avatars/7_123.png',
      42,
      'avatars'
    ),
    false
  );
  assert.equal(
    isOwnedProfileBlobUrl('https://attacker.example/avatars/42_123.png', 42, 'avatars'),
    false
  );
});

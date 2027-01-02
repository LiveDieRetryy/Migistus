import assert from 'node:assert/strict';
import test from 'node:test';
import { safeProfileMediaUrl } from '../src/lib/profileTrust';

test('profile video URLs are restricted to approved providers', () => {
  assert.equal(safeProfileMediaUrl('https://www.youtube.com/watch?v=abc', 'video'), 'https://www.youtube.com/watch?v=abc');
  assert.equal(safeProfileMediaUrl('https://vimeo.com/123', 'video'), 'https://vimeo.com/123');
  assert.equal(safeProfileMediaUrl('https://example.com/video.mp4', 'video'), null);
});

test('profile media rejects unsafe protocols', () => {
  assert.equal(safeProfileMediaUrl('javascript:alert(1)', 'image'), null);
  assert.equal(safeProfileMediaUrl('data:text/html,hello', 'link'), null);
  assert.equal(safeProfileMediaUrl('https://example.com/image.png', 'image'), 'https://example.com/image.png');
});

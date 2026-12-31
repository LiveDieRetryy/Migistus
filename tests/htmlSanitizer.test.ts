import assert from 'node:assert/strict';
import test from 'node:test';
import { sanitizeRichText } from '../src/lib/htmlSanitizer';

test('rich text sanitizer removes active content and unsafe attributes', () => {
  const input = '<p onclick="alert(1)">Safe <strong>text</strong></p>' +
    '<script>alert(1)</script>' +
    '<a href="javascript:alert(1)">bad link</a>' +
    '<img src="https://example.com/image.png" onerror="alert(1)" alt="ok">';
  const output = sanitizeRichText(input);

  assert.match(output, /<p>Safe <strong>text<\/strong><\/p>/);
  assert.doesNotMatch(output, /script|onclick|javascript:|onerror/);
  assert.match(output, /<img src="https:\/\/example\.com\/image\.png" alt="ok">/);
});

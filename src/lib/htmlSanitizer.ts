import { createRequire } from 'module';
import type sanitizeHtmlType from 'sanitize-html';

const require = createRequire(import.meta.url);
const sanitizeHtml: typeof sanitizeHtmlType = require('sanitize-html');

export function sanitizeRichText(value: unknown): string {
  if (typeof value !== 'string') return '';

  return sanitizeHtml(value, {
    allowedTags: [
      'p', 'br', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li',
      'h1', 'h2', 'h3', 'h4', 'blockquote', 'a', 'img',
    ],
    allowedAttributes: {
      a: ['href', 'title'],
      img: ['src', 'alt', 'title', 'width', 'height'],
    },
    allowedSchemes: ['http', 'https', 'mailto'],
    allowedSchemesByTag: {
      img: ['http', 'https'],
    },
    enforceHtmlBoundary: true,
  });
}

export function sanitizeRichText(value: unknown): string {
  if (typeof value !== 'string') return '';

  const withoutActiveContent = value
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|svg|math)[^>]*>[\s\S]*?<\/\1>/gi, '')
    .replace(/<\/?(script|style|iframe|object|embed|svg|math)[^>]*>/gi, '');

  const allowedTags = new Set([
    'p', 'br', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li',
    'h1', 'h2', 'h3', 'h4', 'blockquote', 'a', 'img',
  ]);

  return withoutActiveContent.replace(/<([^>]+)>/g, (tag) => {
    const closing = tag.startsWith('</');
    const match = tag.match(/^<\/?\s*([a-z0-9]+)/i);
    const name = match?.[1]?.toLowerCase();
    if (!name || !allowedTags.has(name)) return '';
    if (closing || name === 'br') return `</${name}>`;
    if (name === 'img') return sanitizeImageTag(tag);
    if (name === 'a') return sanitizeLinkTag(tag);
    return `<${name}>`;
  });
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function readAttribute(tag: string, name: string): string | null {
  const match = tag.match(new RegExp(`\\s${name}\\s*=\\s*([\"'])(.*?)\\1`, 'i'));
  return match?.[2] || null;
}

function sanitizeLinkTag(tag: string): string {
  const href = readAttribute(tag, 'href');
  const title = readAttribute(tag, 'title');
  if (!href || !/^(https?:|mailto:)/i.test(href)) return '<a>';
  return `<a href="${escapeAttribute(href)}"${title ? ` title="${escapeAttribute(title)}"` : ''}>`;
}

function sanitizeImageTag(tag: string): string {
  const src = readAttribute(tag, 'src');
  if (!src || !/^https?:/i.test(src)) return '';
  const attributes = [
    `src="${escapeAttribute(src)}"`,
  ];
  for (const name of ['alt', 'title', 'width', 'height']) {
    const value = readAttribute(tag, name);
    if (value) attributes.push(`${name}="${escapeAttribute(value)}"`);
  }
  return `<img ${attributes.join(' ')}>`;
}

import type { NextApiRequest, NextApiResponse } from 'next';

export const config = {
  api: {
    bodyParser: false,
  },
};

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'content-length',
  'content-encoding',
  'expect',
  'host',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'proxy-connection',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
]);

function getBackendOrigin(): string {
  const configured = process.env.KINGDOM_BACKEND_URL
    || process.env.NEXT_PUBLIC_APP_URL
    || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');

  const url = new URL(configured);
  if (process.env.NODE_ENV === 'production'
    && (url.protocol !== 'https:' || url.hostname === 'localhost')) {
    throw new Error('KINGDOM_BACKEND_URL must be a production HTTPS URL');
  }

  return url.origin;
}

function readBody(req: NextApiRequest): Promise<Buffer | undefined> {
  if (req.method === 'GET' || req.method === 'HEAD') return Promise.resolve(undefined);

  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

function requestOrigin(req: NextApiRequest): string | null {
  const origin = req.headers.origin;
  if (Array.isArray(origin)) return origin[0] || null;
  return origin || null;
}

function expectedOrigin(req: NextApiRequest): string {
  const protocol = req.headers['x-forwarded-proto'] || (process.env.NODE_ENV === 'production' ? 'https' : 'http');
  const host = req.headers['x-forwarded-host'] || req.headers.host;
  return `${Array.isArray(protocol) ? protocol[0] : protocol}://${Array.isArray(host) ? host[0] : host}`;
}

function isUnsafeMethod(method: string): boolean {
  return !['GET', 'HEAD', 'OPTIONS'].includes(method.toUpperCase());
}

function readSetCookies(headers: Headers): string[] {
  const cookieHeaders = headers as Headers & { getSetCookie?: () => string[] };
  if (typeof cookieHeaders.getSetCookie === 'function') {
    const cookies = cookieHeaders.getSetCookie();
    if (cookies.length) return cookies.map(normalizeProxyCookie);
  }

  const combined = headers.get('set-cookie');
  return combined ? [normalizeProxyCookie(combined)] : [];
}

function normalizeProxyCookie(cookie: string): string {
  return cookie.replace(/;\s*Domain=[^;]*/gi, '');
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  try {
    const origin = requestOrigin(req);
    if (isUnsafeMethod(req.method || 'GET') && origin && origin !== expectedOrigin(req)) {
      return res.status(403).json({ error: 'Cross-origin request rejected' });
    }

    const pathSegments = Array.isArray(req.query.path)
      ? req.query.path
      : req.query.path
        ? [req.query.path]
        : [];
    const path = pathSegments.map(encodeURIComponent).join('/');
    const requestUrl = new URL(req.url || '', 'http://kingdom.local');
    const target = new URL(`/api/${path}${requestUrl.search}`, getBackendOrigin());
    const headers = new Headers();

    for (const [name, value] of Object.entries(req.headers)) {
      if (!value || HOP_BY_HOP_HEADERS.has(name.toLowerCase())) continue;
      headers.set(name, Array.isArray(value) ? value.join(', ') : value);
    }

    const body = await readBody(req);
    const upstream = await fetch(target, {
      method: req.method,
      headers,
      body: body ? new Uint8Array(body) : undefined,
      redirect: 'manual',
    });

    upstream.headers.forEach((value, name) => {
      if (name.toLowerCase() === 'set-cookie' || HOP_BY_HOP_HEADERS.has(name.toLowerCase())) return;
      res.setHeader(name, value);
    });

    const cookies = readSetCookies(upstream.headers);
    if (cookies.length) res.setHeader('Set-Cookie', cookies);
    if (path === 'auth/admin-login' || path === 'auth/logout' || path === 'auth/status') {
      res.setHeader('Cache-Control', 'no-store');
    }

    res.status(upstream.status);
    if (upstream.body === null || req.method === 'HEAD') return res.end();
    return res.send(Buffer.from(await upstream.arrayBuffer()));
  } catch (error) {
    console.error('Kingdom API proxy failed:', error);
    return res.status(502).json({
      error: 'Kingdom backend is temporarily unavailable',
      ...(process.env.NODE_ENV !== 'production' && {
        detail: error instanceof Error ? error.message : String(error),
      }),
    });
  }
}

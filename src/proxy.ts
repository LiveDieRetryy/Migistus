import { NextRequest, NextResponse } from 'next/server';

interface RateWindow {
  count: number;
  resetAt: number;
}

const windows = new Map<string, RateWindow>();
const MAX_WINDOWS = 10000;

function clientIp(request: NextRequest) {
  return request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
    || request.headers.get('x-real-ip')
    || 'unknown';
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (
    pathname.startsWith('/_next/')
    || pathname.startsWith('/images/')
    || pathname.startsWith('/Icons/')
    || pathname === '/favicon.ico'
    || pathname === '/robots.txt'
    || pathname === '/sitemap.xml'
    || pathname === '/manifest.webmanifest'
  ) {
    return NextResponse.next();
  }

  const limit = pathname.startsWith('/api/') ? 120 : 240;
  const windowMs = 60_000;
  const now = Date.now();
  const key = `${clientIp(request)}:${pathname.startsWith('/api/') ? 'api' : 'page'}`;
  let current = windows.get(key);

  if (!current || current.resetAt <= now) {
    if (windows.size >= MAX_WINDOWS) windows.clear();
    current = { count: 1, resetAt: now + windowMs };
    windows.set(key, current);
  } else {
    current.count += 1;
  }

  if (current.count > limit) {
    return new NextResponse('Too many requests', {
      status: 429,
      headers: {
        'Retry-After': String(Math.ceil((current.resetAt - now) / 1000)),
        'X-RateLimit-Limit': String(limit),
      },
    });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

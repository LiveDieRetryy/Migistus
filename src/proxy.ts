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

function isBetaExemptPath(pathname: string): boolean {
  return pathname.startsWith('/api/')
    || pathname === '/beta-access'
    || pathname.startsWith('/kingdom')
    || pathname === '/moderation'
    || pathname === '/admin-login'
    || pathname === '/admin-first-login'
    || pathname === '/admin-forgot-password'
    || pathname === '/admin-dashboard';
}

export async function proxy(request: NextRequest) {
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

  if (process.env.NODE_ENV === 'production' && !isBetaExemptPath(pathname)) {
    try {
      const statusResponse = await fetch(
        new URL('/api/auth/beta-status', request.url),
        {
          headers: {
            cookie: request.headers.get('cookie') || '',
            'user-agent': request.headers.get('user-agent') || '',
            'x-forwarded-for': request.headers.get('x-forwarded-for') || '',
          },
          cache: 'no-store',
          signal: AbortSignal.timeout(5000),
        }
      );

      if (!statusResponse.ok) {
        return NextResponse.redirect(new URL('/beta-access', request.url));
      }

      const status = await statusResponse.json();
      if (status.betaModeEnabled && !status.authorized) {
        return NextResponse.redirect(new URL('/beta-access', request.url));
      }
    } catch (error) {
      console.error('Beta access boundary check failed:', error);
      return NextResponse.redirect(new URL('/beta-access', request.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};

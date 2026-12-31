import { NextRequest, NextResponse } from 'next/server';

function getBackendOrigin(): string {
  return process.env.KINGDOM_BACKEND_URL
    || process.env.NEXT_PUBLIC_APP_URL
    || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');
}

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  if (pathname === '/admin-login'
    || pathname === '/admin-forgot-password'
    || pathname === '/reset-password') {
    return NextResponse.next();
  }

  const loginUrl = new URL('/admin-login', request.url);
  try {
    const response = await fetch(new URL('/api/auth/status', getBackendOrigin()), {
      headers: {
        cookie: request.headers.get('cookie') || '',
        'x-forwarded-for': request.headers.get('x-forwarded-for') || '',
        'user-agent': request.headers.get('user-agent') || '',
      },
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) return NextResponse.redirect(loginUrl);
    const data = await response.json();
    if (!data?.authenticated || data?.user?.tier !== 'Admin') {
      return NextResponse.redirect(loginUrl);
    }

    return NextResponse.next();
  } catch (error) {
    console.error('Kingdom session validation failed:', error);
    return NextResponse.redirect(new URL('/admin-login?error=backend', request.url));
  }
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|images|uploads|favicon.ico|manifest.webmanifest).*)',
  ],
};

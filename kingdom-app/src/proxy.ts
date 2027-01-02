import { NextRequest, NextResponse } from 'next/server';

function getBackendOrigin(): string {
  return process.env.KINGDOM_BACKEND_URL
    || process.env.NEXT_PUBLIC_APP_URL
    || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');
}

const STAFF_PATHS: Record<string, string[]> = {
  support: ['support', 'staff-chat', 'users', 'moderation', 'operations'],
  supplier_reviewer: ['suppliers', 'supplier-products', 'support', 'staff-chat', 'operations'],
  operations: ['users', 'operations', 'support', 'staff-chat', 'lifecycle', 'products', 'analytics', 'moderation', 'live-drops', 'coming-soon', 'voting', 'voting-config', 'voting-stats', 'product-pool', 'staff-picks'],
  finance: ['payouts', 'refunds', 'staff-chat', 'analytics', 'operations'],
  marketing: ['users', 'marketing', 'staff-chat', 'analytics', 'operations', 'email-templates'],
};

const PATH_PERMISSIONS: Record<string, string> = {
  support: 'support.manage',
  'staff-chat': 'staff.chat',
  users: 'users.read',
  moderation: 'moderation.manage',
  operations: 'operations.read',
  suppliers: 'suppliers.manage',
  'supplier-products': 'products.manage',
  products: 'products.manage',
  lifecycle: 'products.manage',
  'live-drops': 'products.manage',
  payouts: 'finance.manage',
  refunds: 'finance.manage',
  analytics: 'analytics.read',
  marketing: 'marketing.manage',
  'email-templates': 'marketing.manage',
};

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
    const role = data.user.staffRole || 'super_admin';
    const staffPermissions = new Set<string>(data.user.staffPermissions || []);
    if (data.user.passwordResetRequired && pathname !== '/admin-first-login') {
      return NextResponse.redirect(new URL('/admin-first-login', request.url));
    }
    if (pathname === '/admin-first-login' && !data.user.passwordResetRequired) {
      return NextResponse.redirect(new URL(`/staff/${role.replace('_', '-')}`, request.url));
    }
    if (pathname.startsWith('/kingdom') && role !== 'super_admin') {
      const suffix = pathname === '/kingdom' ? '' : pathname.slice('/kingdom'.length);
      return NextResponse.redirect(
        new URL(`/staff/${role.replace('_', '-')}${suffix}`, request.url)
      );
    }
    if (pathname === '/moderation' && role !== 'super_admin') {
      return NextResponse.redirect(new URL(`/staff/${role.replace('_', '-')}/moderation`, request.url));
    }
    if (pathname.startsWith('/staff/') && role === 'super_admin') {
      return NextResponse.redirect(new URL('/kingdom', request.url));
    }
    if (pathname.startsWith('/staff/') && !pathname.startsWith(`/staff/${role.replace('_', '-')}`)) {
      return NextResponse.redirect(new URL(`/staff/${role.replace('_', '-')}`, request.url));
    }
    if (role !== 'super_admin' && pathname.startsWith(`/staff/${role.replace('_', '-')}/`)) {
      const suffix = pathname.slice(`/staff/${role.replace('_', '-')}/`.length);
      const allowed = STAFF_PATHS[role] || [];
      if (!allowed.some((page) => suffix === page || suffix.startsWith(`${page}/`))) {
        return NextResponse.redirect(new URL(`/staff/${role.replace('_', '-')}`, request.url));
      }
      const firstSegment = suffix.split('/')[0];
      const requiredPermission = PATH_PERMISSIONS[firstSegment];
      if (requiredPermission
        && !data.user.staffViewOnly
        && !staffPermissions.has(requiredPermission)) {
        return NextResponse.redirect(new URL(`/staff/${role.replace('_', '-')}`, request.url));
      }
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

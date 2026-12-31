import { createHash } from 'crypto';
import { parse, serialize } from 'cookie';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionToken } from '@/lib/session';
import { isStaffRole, type StaffRole } from '@/lib/staffRoles';

const COOKIE_NAME = 'migistus_staff_view_role';

function signature(sessionToken: string, role: StaffRole): string {
  return createHash('sha256').update(`${sessionToken}:${role}:staff-view`).digest('hex');
}

export function getStaffViewRole(req: NextApiRequest): StaffRole | null {
  const cookie = parse(req.headers.cookie || '')[COOKIE_NAME];
  const sessionToken = getSessionToken(req);
  if (!cookie || !sessionToken) return null;

  const separator = cookie.indexOf('.');
  if (separator <= 0) return null;
  const role = cookie.slice(0, separator);
  const suppliedSignature = cookie.slice(separator + 1);
  if (!isStaffRole(role) || role === 'super_admin') return null;
  return suppliedSignature === signature(sessionToken, role) ? role : null;
}

export function setStaffViewRole(
  req: NextApiRequest,
  res: NextApiResponse,
  role: StaffRole | null
): void {
  const sessionToken = getSessionToken(req);
  if (!sessionToken) return;
  const value = role
    ? `${role}.${signature(sessionToken, role)}`
    : '';
  res.setHeader('Set-Cookie', serialize(COOKIE_NAME, value, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: role ? 60 * 60 : 0,
    path: '/',
  }));
}

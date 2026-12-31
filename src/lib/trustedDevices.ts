import { randomBytes, createHash, randomUUID } from 'crypto';
import { serialize, parse } from 'cookie';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { IncomingMessage } from 'http';
import { sql } from '@vercel/postgres';

const COOKIE_NAME = 'migistus_trusted_device';
const TRUST_DURATION_SECONDS = 30 * 24 * 60 * 60;

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

function deviceLabel(userAgent: unknown): string {
  const value = typeof userAgent === 'string' ? userAgent : 'Unknown device';
  return value.slice(0, 240);
}

export function getTrustedDeviceToken(req: Pick<IncomingMessage, 'headers'>): string | null {
  const cookies = parse(req.headers.cookie || '');
  return cookies[COOKIE_NAME] || null;
}

export async function isTrustedAdminDevice(req: NextApiRequest, userId: number): Promise<boolean> {
  const token = getTrustedDeviceToken(req);
  if (!token) return false;

  const result = await sql`
    UPDATE admin_trusted_devices
    SET last_used_at = CURRENT_TIMESTAMP
    WHERE token_hash = ${hashToken(token)}
      AND user_id = ${userId}
      AND revoked_at IS NULL
      AND expires_at > CURRENT_TIMESTAMP
    RETURNING id
  `;
  return result.rows.length > 0;
}

export async function createTrustedAdminDevice(
  res: NextApiResponse,
  userId: number,
  req: NextApiRequest
): Promise<void> {
  const token = randomBytes(32).toString('hex');
  const id = randomUUID();
  const expiresAt = new Date(Date.now() + TRUST_DURATION_SECONDS * 1000);
  const forwardedFor = req.headers['x-forwarded-for'];

  await sql`
    INSERT INTO admin_trusted_devices (
      id, user_id, token_hash, label, ip_address, user_agent, expires_at
    )
    VALUES (
      ${id}::uuid,
      ${userId},
      ${hashToken(token)},
      ${deviceLabel(req.headers['user-agent'])},
      ${Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor || req.socket.remoteAddress || null},
      ${deviceLabel(req.headers['user-agent'])},
      ${expiresAt.toISOString()}
    )
  `;

  const trustedCookie = serialize(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    maxAge: TRUST_DURATION_SECONDS,
    path: '/',
  });
  const existing = res.getHeader('Set-Cookie');
  res.setHeader(
    'Set-Cookie',
    existing
      ? [...(Array.isArray(existing) ? existing : [String(existing)]), trustedCookie]
      : trustedCookie
  );
}

export async function revokeTrustedAdminDevices(userId: number): Promise<number> {
  const result = await sql`
    UPDATE admin_trusted_devices
    SET revoked_at = CURRENT_TIMESTAMP
    WHERE user_id = ${userId}
      AND revoked_at IS NULL
    RETURNING id
  `;
  return result.rows.length;
}

export async function recordStaffSecurityEvent(data: {
  userId: number;
  eventType: string;
  severity?: 'info' | 'medium' | 'high' | 'critical';
  details?: Record<string, unknown>;
  req: NextApiRequest;
}): Promise<void> {
  const forwardedFor = data.req.headers['x-forwarded-for'];
  await sql`
    INSERT INTO staff_security_events (
      user_id, event_type, severity, details, ip_address, user_agent
    )
    VALUES (
      ${data.userId},
      ${data.eventType},
      ${data.severity || 'info'},
      ${JSON.stringify(data.details || {})},
      ${Array.isArray(forwardedFor) ? forwardedFor[0] : forwardedFor || data.req.socket.remoteAddress || null},
      ${String(data.req.headers['user-agent'] || '')}
    )
  `;
}

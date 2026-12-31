import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { recordStaffSecurityEvent } from '@/lib/trustedDevices';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session) return;

  if (req.method === 'GET') {
    const result = await sql`
      SELECT id, label, ip_address, user_agent, last_used_at, expires_at, created_at
      FROM admin_trusted_devices
      WHERE user_id = ${session.userId}
        AND revoked_at IS NULL
        AND expires_at > CURRENT_TIMESTAMP
      ORDER BY last_used_at DESC
    `;
    return res.status(200).json({ devices: result.rows });
  }

  if (req.method === 'DELETE') {
    if (req.body?.all === true) {
      const result = await sql`
        UPDATE admin_trusted_devices
        SET revoked_at = CURRENT_TIMESTAMP
        WHERE user_id = ${session.userId}
          AND revoked_at IS NULL
        RETURNING id
      `;
      await recordStaffSecurityEvent({
        userId: session.userId,
        eventType: 'trusted_devices_revoked',
        severity: 'high',
        details: { count: result.rows.length },
        req,
      });
      return res.status(200).json({ revoked: result.rows.length });
    }

    const id = String(req.body?.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) {
      return res.status(400).json({ error: 'Trusted device ID is required' });
    }

    const result = await sql`
      UPDATE admin_trusted_devices
      SET revoked_at = CURRENT_TIMESTAMP
      WHERE id = ${id}::uuid
        AND user_id = ${session.userId}
        AND revoked_at IS NULL
      RETURNING id
    `;
    if (result.rows[0]) {
      await recordStaffSecurityEvent({
        userId: session.userId,
        eventType: 'trusted_device_revoked',
        severity: 'high',
        details: { deviceId: id },
        req,
      });
    }
    return res.status(200).json({ revoked: result.rows.length });
  }

  res.setHeader('Allow', ['GET', 'DELETE']);
  return res.status(405).json({ error: 'Method not allowed' });
}

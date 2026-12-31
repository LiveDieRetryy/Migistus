import type { NextApiRequest, NextApiResponse } from 'next';
import { sql } from '@vercel/postgres';
import { requireAdmin } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const session = await requireAdmin(req, res);
  if (!session || session.staffRole !== 'super_admin' || !isMasterAdminEmail(session.email)) {
    if (session) res.status(403).json({ error: 'Master Admin access required' });
    return;
  }
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const [security, audit, trusted, activeSessions] = await Promise.all([
    sql`
      SELECT e.*, u.username
      FROM staff_security_events e
      LEFT JOIN users u ON u.id = e.user_id
      ORDER BY e.created_at DESC
      LIMIT 100
    `,
    sql`
      SELECT l.*, u.username, u.email
      FROM admin_audit_logs l
      LEFT JOIN users u ON u.id = l.admin_id
      ORDER BY l.created_at DESC
      LIMIT 200
    `,
    sql`
      SELECT d.*, u.username
      FROM admin_trusted_devices d
      JOIN users u ON u.id = d.user_id
      WHERE d.revoked_at IS NULL
        AND d.expires_at > CURRENT_TIMESTAMP
      ORDER BY d.last_used_at DESC
    `,
    sql`
      SELECT s.id, s.user_id, u.username, COALESCE(sp.role, 'super_admin') AS role,
        s.ip_address, s.user_agent, s.created_at, s.expires_at, s.last_seen_at
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      LEFT JOIN staff_profiles sp ON sp.user_id = s.user_id
      WHERE u.tier = 'Admin'
        AND s.revoked_at IS NULL
        AND s.expires_at > CURRENT_TIMESTAMP
      ORDER BY s.last_seen_at DESC NULLS LAST, s.created_at DESC
    `,
  ]);

  return res.status(200).json({
    securityEvents: security.rows,
    auditEvents: audit.rows,
    trustedDevices: trusted.rows,
    activeSessions: activeSessions.rows,
  });
}

import type { NextApiRequest, NextApiResponse } from 'next';
import { getSessionFromRequest } from '@/lib/session';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { isStaffRole } from '@/lib/staffRoles';
import { setStaffViewRole } from '@/lib/staffViewMode';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: 'Method not allowed' });
  }
  const session = await getSessionFromRequest(req);
  if (!session || session.tier !== 'Admin' || !isMasterAdminEmail(session.email)) {
    return res.status(403).json({ error: 'Master Admin access required' });
  }
  if (req.body?.clear === true) {
    setStaffViewRole(req, res, null);
    return res.status(200).json({ success: true, portalPath: '/kingdom' });
  }
  if (!isStaffRole(req.body?.role) || req.body.role === 'super_admin') {
    return res.status(400).json({ error: 'A staff view role is required' });
  }
  setStaffViewRole(req, res, req.body.role);
  return res.status(200).json({
    success: true,
    portalPath: `/staff/${req.body.role.replace('_', '-')}`,
    viewOnly: true,
  });
}

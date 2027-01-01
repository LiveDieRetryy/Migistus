import type { NextApiRequest, NextApiResponse } from 'next';
import { db } from '@/lib/db';
import { getSetupSessionFromRequest } from '@/lib/session';
import { getStaffViewRole } from '@/lib/staffViewMode';
import { isMasterAdminEmail } from '@/lib/adminEmail';
import { STAFF_PERMISSION_TASKS, hasStaffPermission } from '@/lib/staffRoles';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ error: 'Method not allowed' });
  }

  res.setHeader('Cache-Control', 'no-store');
  const session = await getSetupSessionFromRequest(req);
  if (!session) {
    return res.status(200).json({ authenticated: false, user: null });
  }

  const user = await db.getUserById(session.userId);
  if (!user || user.banned) {
    return res.status(200).json({ authenticated: false, user: null });
  }

  return res.status(200).json({
    authenticated: true,
    user: {
      id: user.id,
      username: user.username,
      email: user.email,
      tier: user.tier || 'Initiate',
      staffRole: isMasterAdminEmail(user.email)
        ? getStaffViewRole(req) || session.staffRole
        : session.staffRole,
      realStaffRole: session.staffRole,
      staffViewOnly: isMasterAdminEmail(user.email) && Boolean(getStaffViewRole(req)),
      staffPermissions: session.staffRole === 'super_admin'
        ? STAFF_PERMISSION_TASKS.map(([permission]) => permission)
        : session.staffRole
          ? STAFF_PERMISSION_TASKS
              .map(([permission]) => permission)
              .filter((permission) => hasStaffPermission(session.staffRole!, permission, {
                allowed: session.staffAllowedPermissions,
                denied: session.staffDeniedPermissions,
                roleAllowed: session.roleAllowedPermissions,
                roleDenied: session.roleDeniedPermissions,
              }))
          : [],
      passwordResetRequired: user.password_reset_required === true,
      isMasterAdmin: isMasterAdminEmail(user.email),
      firstName: user.first_name || '',
      lastName: user.last_name || '',
      avatar: user.avatar || null,
      stripeCustomerId: user.stripe_customer_id || undefined,
      stripeSubscriptionId: user.stripe_subscription_id || undefined,
      stripeSubscriptionStatus: user.stripe_subscription_status || undefined,
      subscriptionCurrentPeriodEnd: user.subscription_current_period_end || undefined,
    },
  });
}

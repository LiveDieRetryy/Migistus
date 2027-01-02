export const STAFF_ROLES = [
  'super_admin',
  'support',
  'supplier_reviewer',
  'operations',
  'finance',
  'marketing',
] as const;

export type StaffRole = typeof STAFF_ROLES[number];
export type StaffPermission =
  | 'admin.all'
  | 'users.read'
  | 'users.write'
  | 'support.manage'
  | 'staff.chat'
  | 'moderation.manage'
  | 'suppliers.manage'
  | 'products.manage'
  | 'finance.manage'
  | 'marketing.manage'
  | 'system.manage'
  | 'security.manage'
  | 'analytics.read'
  | 'operations.read';

export const STAFF_PERMISSION_TASKS = [
  ['users.read', 'Read user context'],
  ['users.write', 'Manage and enforce users'],
  ['support.manage', 'Manage support queue'],
  ['staff.chat', 'Use staff communications'],
  ['moderation.manage', 'Moderate reports and content'],
  ['suppliers.manage', 'Review suppliers and documents'],
  ['products.manage', 'Manage products and lifecycle'],
  ['finance.manage', 'Manage refunds and payouts'],
  ['marketing.manage', 'Create and send campaigns'],
  ['operations.read', 'View operations queue'],
  ['analytics.read', 'View analytics'],
  ['system.manage', 'Manage system configuration'],
  ['security.manage', 'Manage security and recovery'],
] as const;

const ROLE_PERMISSIONS: Record<StaffRole, ReadonlySet<StaffPermission>> = {
  super_admin: new Set<StaffPermission>(['admin.all']),
  support: new Set<StaffPermission>([
    'staff.chat',
    'users.read',
    'support.manage',
    'moderation.manage',
    'operations.read',
  ]),
  supplier_reviewer: new Set<StaffPermission>([
    'staff.chat',
    'suppliers.manage',
    'products.manage',
    'support.manage',
    'operations.read',
  ]),
  operations: new Set<StaffPermission>([
    'staff.chat',
    'users.read',
    'products.manage',
    'moderation.manage',
    'support.manage',
    'analytics.read',
    'operations.read',
  ]),
  finance: new Set<StaffPermission>([
    'staff.chat',
    'finance.manage',
    'analytics.read',
    'operations.read',
  ]),
  marketing: new Set<StaffPermission>([
    'staff.chat',
    'marketing.manage',
    'analytics.read',
    'users.read',
    'operations.read',
  ]),
};

export function isStaffRole(value: unknown): value is StaffRole {
  return typeof value === 'string'
    && STAFF_ROLES.includes(value as StaffRole);
}

export function hasStaffPermission(
  role: StaffRole,
  permission: StaffPermission,
  overrides?: {
    allowed?: string[];
    denied?: string[];
    roleAllowed?: string[];
    roleDenied?: string[];
  }
): boolean {
  if (role === 'super_admin') return true;
  if (overrides?.denied?.includes(permission)) return false;
  if (overrides?.allowed?.includes(permission)) return true;
  if (overrides?.roleDenied?.includes(permission)) return false;
  if (overrides?.roleAllowed?.includes(permission)) return true;
  return ROLE_PERMISSIONS[role].has(permission);
}

export function defaultPermissionsForRole(role: StaffRole): StaffPermission[] {
  return Array.from(ROLE_PERMISSIONS[role]);
}

export function staffPortalPath(role: StaffRole): string {
  return role === 'super_admin' ? '/kingdom' : `/staff/${role.replace('_', '-')}`;
}

export function requiredPermissionForApi(url: string, method = 'GET'): StaffPermission {
  const path = url.split('?')[0];
  if (path.includes('/api/admin/approvals')) return 'operations.read';
  if (path.includes('/api/admin/staff-chat')) return 'staff.chat';
  if (path.includes('/api/admin/support')
    || path.includes('/api/support/')
    || path === '/api/support'
    || path.includes('/api/admin/set-conversation-pending')) {
    return 'support.manage';
  }
  if (path.includes('/api/admin/supplier')
    || path.includes('/api/auth/supplier-registration')
    || path.includes('/api/supplier/documents')
    || path.includes('/api/supplier/products')) {
    return 'suppliers.manage';
  }
  if (path.includes('/api/payouts')
    || path.includes('/api/refunds')
    || path.includes('/api/admin/reconcile')) {
    return 'finance.manage';
  }
  if (path.includes('/api/marketing')
    || path.includes('/api/admin/email-templates')
    || path.includes('/api/admin/launch-funnel')) {
    return 'marketing.manage';
  }
  if (path.includes('/api/reports')
    || path.includes('/api/admin/profile-trust')
    || path.includes('/kingdom/profile-trust')
    || path.includes('/api/moderation')
    || path.includes('/api/products/chat/report')) {
    return 'moderation.manage';
  }
  if (path.includes('/api/users/')
    || path.includes('/api/users')) {
    return method === 'GET' ? 'users.read' : 'users.write';
  }
  if (path.includes('/api/products')
    || path.includes('/api/product-lifecycle')
    || path.includes('/api/coming-soon')
    || path.includes('/api/live-drops')
    || path.includes('/api/staff-picks')
    || path.includes('/api/voting')
    || path.includes('/api/votes')
    || path.includes('/api/tier-rewards')) {
    return 'products.manage';
  }
  if (path.includes('/api/admin/trusted-devices')
    || path.includes('/api/admin/mfa-recovery')
    || path.includes('/api/admin/reset-password')
    || path.includes('/api/auth/admin-login')) {
    return 'security.manage';
  }
  if (path.includes('/api/analytics')
    || path.includes('/api/metrics')
    || path.includes('/api/admin/stats')) {
    return 'analytics.read';
  }
  if (path.includes('/api/admin/operations')) return 'operations.read';
  return 'system.manage';
}

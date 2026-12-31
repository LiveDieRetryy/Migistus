import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hasStaffPermission,
  requiredPermissionForApi,
  staffPortalPath,
} from '@/lib/staffRoles';
import { generateTemporaryPassword } from '@/lib/staffInvitations';

test('staff roles are least-privileged and Super Admin retains full access', () => {
  assert.equal(hasStaffPermission('support', 'support.manage'), true);
  assert.equal(hasStaffPermission('support', 'finance.manage'), false);
  assert.equal(hasStaffPermission('finance', 'finance.manage'), true);
  assert.equal(hasStaffPermission('finance', 'suppliers.manage'), false);
  assert.equal(hasStaffPermission('super_admin', 'system.manage'), true);
});

test('Master Admin permission overrides can grant or revoke individual tasks', () => {
  assert.equal(hasStaffPermission('support', 'finance.manage', {
    allowed: ['finance.manage'],
  }), true);
  assert.equal(hasStaffPermission('finance', 'finance.manage', {
    denied: ['finance.manage'],
  }), false);
});

test('Admin endpoint permissions and staff landing pages are stable', () => {
  assert.equal(requiredPermissionForApi('/api/payouts', 'PUT'), 'finance.manage');
  assert.equal(requiredPermissionForApi('/api/users', 'GET'), 'users.read');
  assert.equal(requiredPermissionForApi('/api/users/42', 'DELETE'), 'users.write');
  assert.equal(requiredPermissionForApi('/api/marketing/campaigns', 'POST'), 'marketing.manage');
  assert.equal(staffPortalPath('supplier_reviewer'), '/staff/supplier-reviewer');
  assert.equal(staffPortalPath('super_admin'), '/kingdom');
});

test('temporary staff passwords are URL-safe, long, and regenerated', () => {
  const first = generateTemporaryPassword();
  const second = generateTemporaryPassword();
  assert.equal(first.length, 20);
  assert.match(first, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(first, second);
});

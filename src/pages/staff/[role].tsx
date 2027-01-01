import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import { staffPortalPath, type StaffRole } from '@/lib/staffRoles';

const ROLE_CONFIG: Record<Exclude<StaffRole, 'super_admin'>, {
  title: string;
  description: string;
  links: Array<{ href: string; title: string; description: string }>;
}> = {
  support: {
    title: 'Support & Safety',
    description: 'Customer support, moderation, reports, and account context.',
    links: [
      { href: '/kingdom/support', title: 'Support Queue', description: 'Respond to customer and supplier tickets.' },
      { href: '/moderation', title: 'Moderation', description: 'Review reports and safety issues.' },
      { href: '/kingdom/users', title: 'User Context', description: 'Inspect account and enforcement history.' },
      { href: '/kingdom/operations', title: 'Operations Queue', description: 'See support and safety work requiring attention.' },
    ],
  },
  'supplier_reviewer': {
    title: 'Supplier Review',
    description: 'Applications, compliance documents, and product submissions.',
    links: [
      { href: '/kingdom/suppliers', title: 'Supplier Applications', description: 'Review, approve, reject, or request revisions.' },
      { href: '/kingdom/supplier-products', title: 'Product Reviews', description: 'Review supplier product submissions.' },
      { href: '/kingdom/support', title: 'Supplier Support', description: 'Communicate with supplier accounts.' },
    ],
  },
  operations: {
    title: 'Kingdom Operations',
    description: 'Products, lifecycle stages, moderation, and execution queues.',
    links: [
      { href: '/kingdom/operations', title: 'Operations Queue', description: 'Review work requiring staff action.' },
      { href: '/kingdom/products', title: 'Products', description: 'Manage the product catalog.' },
      { href: '/kingdom/lifecycle', title: 'Lifecycle', description: 'Advance and monitor product stages.' },
      { href: '/kingdom/live-drops', title: 'Live Drops', description: 'Manage active and scheduled drops.' },
    ],
  },
  finance: {
    title: 'Finance & Payouts',
    description: 'Refunds, supplier payouts, reconciliation, and readiness.',
    links: [
      { href: '/kingdom/payouts', title: 'Payout Ledger', description: 'Review pending, held, and completed payouts.' },
      { href: '/kingdom/refunds', title: 'Refunds', description: 'Review customer refund requests.' },
      { href: '/kingdom/analytics', title: 'Financial Analytics', description: 'Inspect platform and launch metrics.' },
      { href: '/kingdom/operations', title: 'Exceptions', description: 'Review financial exceptions and holds.' },
    ],
  },
  marketing: {
    title: 'Marketing',
    description: 'Campaigns, audience targeting, email templates, and analytics.',
    links: [
      { href: '/kingdom/marketing', title: 'Campaigns', description: 'Preview and send targeted campaigns.' },
      { href: '/kingdom/email-templates', title: 'Email Templates', description: 'Review and edit branded templates.' },
      { href: '/kingdom/analytics', title: 'Analytics', description: 'Review campaign and launch metrics.' },
      { href: '/kingdom/users', title: 'Audience Context', description: 'Inspect segments and opted-in users.' },
    ],
  },
};

export default function StaffPortalPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const routeRole = String(router.query.role || '').replace('-', '_');
  const role = routeRole as Exclude<StaffRole, 'super_admin'>;
  const config = ROLE_CONFIG[role];
  const [status, setStatus] = useState({ counts: [] as Array<{ label: string; value: number }> });
  const [approvals, setApprovals] = useState<Array<{
    id: string;
    action: string;
    status: string;
    created_at: string;
    requested_by: number;
    requested_by_name: string;
  }>>([]);

  useEffect(() => {
    if (loading) return;
    if (!user || user.tier !== 'Admin') {
      void router.replace('/admin-login');
      return;
    }
    if (user.staffRole === 'super_admin') return;
    if (user.staffRole !== role) {
      void router.replace(user.staffRole ? staffPortalPath(user.staffRole) : '/admin-login');
    }
  }, [loading, role, router, user]);

  useEffect(() => {
    if (!config) return;
    fetch('/api/admin/operations')
      .then(async (response) => {
        if (!response.ok) return;
        const data = await response.json();
        setStatus({
          counts: Object.entries(data.counts || {}).slice(0, 6).map(([label, value]) => ({
            label: label.replace(/_/g, ' '),
            value: Number(value || 0),
          })),
        });
      })
      .catch((error) => console.error('Failed to load staff portal summary:', error));
    fetch('/api/admin/approvals')
      .then(async (response) => response.ok ? response.json() : { approvals: [] })
      .then((data) => setApprovals(data.approvals || []))
      .catch((error) => console.error('Failed to load approval requests:', error));
  }, [config]);

  const title = useMemo(() => config?.title || 'Staff Portal', [config]);
  const canUseLink = (href: string) => {
    const permission = href.includes('/moderation')
      ? 'moderation.manage'
      : href.includes('/support')
        ? 'support.manage'
        : href.includes('/suppliers')
          ? 'suppliers.manage'
          : href.includes('/supplier-products')
            ? 'products.manage'
            : href.includes('/products') || href.includes('/lifecycle') || href.includes('/live-drops')
              ? 'products.manage'
              : href.includes('/payouts') || href.includes('/refunds')
                ? 'finance.manage'
                : href.includes('/marketing') || href.includes('/email-templates')
                  ? 'marketing.manage'
                  : href.includes('/analytics')
                    ? 'analytics.read'
                    : href.includes('/users')
                      ? 'users.read'
                      : href.includes('/operations')
                        ? 'operations.read'
                        : 'portal.home';
    return permission === 'portal.home'
      || user?.staffViewOnly
      || user?.staffPermissions?.includes(permission);
  };
  if (!config || (!loading && !user)) return null;

  return (
    <>
      <Head><title>{title} - MIGISTUS Kingdom</title></Head>
      <main className="min-h-full bg-zinc-950 px-6 py-10 text-white">
        <div className="mx-auto max-w-5xl">
          <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-yellow-400">MIGISTUS Kingdom Staff</p>
              <h1 className="mt-2 text-4xl font-bold">{title}</h1>
              <p className="mt-3 max-w-2xl text-zinc-400">{config.description}</p>
              {user?.staffViewOnly && (
                <div className="mt-4 flex items-center gap-3 rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-3 text-sm text-yellow-200">
                  <span>Read-only Super Admin preview of this role.</span>
                  <button
                    onClick={async () => {
                      const response = await fetch('/api/admin/view-as', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ clear: true }),
                      });
                      if (response.ok) window.location.assign('/kingdom');
                    }}
                    className="font-semibold underline"
                  >
                    Return to King’s Domain
                  </button>
                </div>
              )}
            </div>
            <button
              onClick={async () => {
                await fetch('/api/auth/logout', { method: 'POST' });
                window.location.assign('/admin-login');
              }}
              className="rounded-lg border border-zinc-700 px-4 py-2 hover:border-red-400 hover:text-red-300"
            >
              Sign Out
            </button>
          </div>

          {status.counts.length > 0 && (
            <div className="mb-8 grid grid-cols-2 gap-3 md:grid-cols-3">
              {status.counts.map((item) => (
                <div key={item.label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4">
                  <p className="text-2xl font-bold text-yellow-400">{item.value}</p>
                  <p className="text-sm text-zinc-400">{item.label}</p>
                </div>
              ))}
            </div>
          )}

          {approvals.some((approval) => approval.status === 'pending' || approval.status === 'approved') && (
            <div className="mb-8 rounded-xl border border-yellow-500/30 bg-yellow-500/10 p-4">
              <h2 className="font-semibold text-yellow-200">Critical action approvals</h2>
              <div className="mt-3 space-y-2 text-sm">
                {approvals
                  .filter((approval) => approval.status === 'pending' || approval.status === 'approved')
                  .slice(0, 8)
                  .map((approval) => (
                    <div key={approval.id} className="flex justify-between gap-4 border-t border-yellow-500/10 pt-2">
                      <span>{approval.action} · {approval.requested_by_name}</span>
                      <div className="flex items-center gap-2">
                        <span className={approval.status === 'approved' ? 'text-green-300' : 'text-yellow-300'}>
                          {approval.status === 'approved' ? 'Approved — retry action' : 'Pending approval'}
                        </span>
                        {!user?.staffViewOnly
                          && approval.status === 'pending'
                          && Number(approval.requested_by) !== Number(user?.id) && (
                          <>
                            <button
                              onClick={async () => {
                                const response = await fetch('/api/admin/approvals', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: approval.id, decision: 'approved' }),
                                });
                                if (response.ok) setApprovals((current) => current.map((item) =>
                                  item.id === approval.id ? { ...item, status: 'approved' } : item
                                ));
                              }}
                              className="rounded bg-green-600 px-2 py-1 text-xs text-white"
                            >
                              Approve
                            </button>
                            <button
                              onClick={async () => {
                                const response = await fetch('/api/admin/approvals', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: approval.id, decision: 'rejected' }),
                                });
                                if (response.ok) setApprovals((current) => current.map((item) =>
                                  item.id === approval.id ? { ...item, status: 'rejected' } : item
                                ));
                              }}
                              className="rounded bg-red-600 px-2 py-1 text-xs text-white"
                            >
                              Reject
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {config.links.filter((link) => canUseLink(link.href)).map((link) => (
              <Link
                key={link.href}
                href={link.href === '/moderation'
                  ? `/staff/${role}/moderation`
                  : `/staff/${role}${link.href.replace('/kingdom', '')}`}
                className="rounded-xl border border-zinc-800 bg-zinc-900 p-6 hover:border-yellow-500/50"
              >
                <h2 className="text-xl font-semibold">{link.title}</h2>
                <p className="mt-2 text-sm text-zinc-400">{link.description}</p>
              </Link>
            ))}
          </div>
        </div>
      </main>
    </>
  );
}

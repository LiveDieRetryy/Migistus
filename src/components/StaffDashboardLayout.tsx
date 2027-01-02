import { ReactNode, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';
import type { StaffRole } from '@/lib/staffRoles';

type StaffNavItem = {
  id: string;
  label: string;
  description: string;
  icon: string;
  href: string;
  permission: string;
};

const ROLE_SHELL: Record<Exclude<StaffRole, 'super_admin'>, {
  title: string;
  subtitle: string;
  icon: string;
  color: string;
  items: StaffNavItem[];
}> = {
  support: {
    title: 'Support & Safety',
    subtitle: 'Customer care and community moderation',
    icon: '🎧',
    color: 'from-blue-500 to-cyan-500',
    items: [
      { id: 'home', label: 'Home', description: 'Role overview', icon: '🏠', href: '/staff/support', permission: 'portal.home' },
      { id: 'support', label: 'Support Queue', description: 'Tickets and replies', icon: '🎧', href: '/staff/support/support', permission: 'support.manage' },
      { id: 'moderation', label: 'Moderation', description: 'Reports and safety', icon: '🛡️', href: '/staff/support/moderation', permission: 'moderation.manage' },
      { id: 'users', label: 'User Context', description: 'Account history', icon: '👥', href: '/staff/support/users', permission: 'users.read' },
      { id: 'operations', label: 'Operations Queue', description: 'Required work', icon: '🚨', href: '/staff/support/operations', permission: 'operations.read' },
      { id: 'staff-chat', label: 'Staff Comms', description: 'Internal messages', icon: '💬', href: '/staff/support/staff-chat', permission: 'staff.chat' },
    ],
  },
  supplier_reviewer: {
    title: 'Supplier Review',
    subtitle: 'Applications, compliance, and products',
    icon: '🏭',
    color: 'from-purple-500 to-fuchsia-500',
    items: [
      { id: 'home', label: 'Home', description: 'Role overview', icon: '🏠', href: '/staff/supplier-reviewer', permission: 'portal.home' },
      { id: 'suppliers', label: 'Applications', description: 'Supplier decisions', icon: '🏭', href: '/staff/supplier-reviewer/suppliers', permission: 'suppliers.manage' },
      { id: 'supplier-products', label: 'Product Reviews', description: 'Submitted products', icon: '📦', href: '/staff/supplier-reviewer/supplier-products', permission: 'products.manage' },
      { id: 'support', label: 'Supplier Support', description: 'Staff conversations', icon: '🎧', href: '/staff/supplier-reviewer/support', permission: 'support.manage' },
      { id: 'operations', label: 'Operations Queue', description: 'Review workload', icon: '🚨', href: '/staff/supplier-reviewer/operations', permission: 'operations.read' },
      { id: 'staff-chat', label: 'Staff Comms', description: 'Internal messages', icon: '💬', href: '/staff/supplier-reviewer/staff-chat', permission: 'staff.chat' },
    ],
  },
  operations: {
    title: 'Kingdom Operations',
    subtitle: 'Products, lifecycle, and execution',
    icon: '⚙️',
    color: 'from-amber-500 to-orange-500',
    items: [
      { id: 'home', label: 'Home', description: 'Role overview', icon: '🏠', href: '/staff/operations', permission: 'portal.home' },
      { id: 'operations', label: 'Operations Queue', description: 'Action required', icon: '🚨', href: '/staff/operations/operations', permission: 'operations.read' },
      { id: 'products', label: 'Products', description: 'Catalog controls', icon: '📦', href: '/staff/operations/products', permission: 'products.manage' },
      { id: 'lifecycle', label: 'Lifecycle', description: 'Product stages', icon: '🔄', href: '/staff/operations/lifecycle', permission: 'products.manage' },
      { id: 'live-drops', label: 'Live Drops', description: 'Active drops', icon: '🔥', href: '/staff/operations/live-drops', permission: 'products.manage' },
      { id: 'users', label: 'User Context', description: 'Account context', icon: '👥', href: '/staff/operations/users', permission: 'users.read' },
      { id: 'staff-chat', label: 'Staff Comms', description: 'Internal messages', icon: '💬', href: '/staff/operations/staff-chat', permission: 'staff.chat' },
    ],
  },
  finance: {
    title: 'Finance & Payouts',
    subtitle: 'Refunds, payouts, and reconciliation',
    icon: '💳',
    color: 'from-green-500 to-emerald-500',
    items: [
      { id: 'home', label: 'Home', description: 'Role overview', icon: '🏠', href: '/staff/finance', permission: 'portal.home' },
      { id: 'payouts', label: 'Payout Ledger', description: 'Supplier payouts', icon: '💳', href: '/staff/finance/payouts', permission: 'finance.manage' },
      { id: 'refunds', label: 'Refunds', description: 'Customer requests', icon: '💰', href: '/staff/finance/refunds', permission: 'finance.manage' },
      { id: 'operations', label: 'Exceptions', description: 'Holds and failures', icon: '🚨', href: '/staff/finance/operations', permission: 'operations.read' },
      { id: 'analytics', label: 'Financial Analytics', description: 'Metrics and trends', icon: '📊', href: '/staff/finance/analytics', permission: 'analytics.read' },
      { id: 'staff-chat', label: 'Staff Comms', description: 'Internal messages', icon: '💬', href: '/staff/finance/staff-chat', permission: 'staff.chat' },
    ],
  },
  marketing: {
    title: 'Marketing',
    subtitle: 'Campaigns, audiences, and templates',
    icon: '📢',
    color: 'from-pink-500 to-rose-500',
    items: [
      { id: 'home', label: 'Home', description: 'Role overview', icon: '🏠', href: '/staff/marketing', permission: 'portal.home' },
      { id: 'marketing', label: 'Campaigns', description: 'Create and send', icon: '📢', href: '/staff/marketing/marketing', permission: 'marketing.manage' },
      { id: 'email-templates', label: 'Email Templates', description: 'Branded templates', icon: '📧', href: '/staff/marketing/email-templates', permission: 'marketing.manage' },
      { id: 'analytics', label: 'Analytics', description: 'Campaign metrics', icon: '📊', href: '/staff/marketing/analytics', permission: 'analytics.read' },
      { id: 'users', label: 'Audience Context', description: 'Segments and users', icon: '👥', href: '/staff/marketing/users', permission: 'users.read' },
      { id: 'staff-chat', label: 'Staff Comms', description: 'Internal messages', icon: '💬', href: '/staff/marketing/staff-chat', permission: 'staff.chat' },
    ],
  },
};

export default function StaffDashboardLayout({ children }: { children: ReactNode }) {
  const router = useRouter();
  const { user } = useAuth();
  const role = (user?.staffRole || 'support') as Exclude<StaffRole, 'super_admin'>;
  const shell = ROLE_SHELL[role] || ROLE_SHELL.support;
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [mentions, setMentions] = useState(0);
  const route = router.asPath.split('?')[0];

  useEffect(() => {
    let active = true;
    const loadUnread = async () => {
      const response = await fetch('/api/admin/staff-chat', { cache: 'no-store' });
      if (!response.ok || !active) return;
      const data = await response.json();
      setUnread((data.channels || []).reduce(
        (total: number, channel: { unread_count?: number }) => total + Number(channel.unread_count || 0),
        0
      ));
      const mentionResponse = await fetch('/api/admin/staff-chat?action=unread-mentions', { cache: 'no-store' });
      if (mentionResponse.ok && active) {
        setMentions(Number((await mentionResponse.json()).mentions || 0));
      }
    };
    void loadUnread();
    const timer = setInterval(loadUnread, 10000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="flex h-screen overflow-hidden bg-zinc-950 text-white">
      {mobileOpen && <button aria-label="Close navigation" onClick={() => setMobileOpen(false)} className="fixed inset-0 z-40 bg-black/70 lg:hidden" />}
      <aside className={`${mobileOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-50 flex w-72 flex-col border-r border-zinc-800 bg-zinc-950 transition-transform lg:static lg:translate-x-0`}>
        <div className="border-b border-zinc-800 p-5">
          <div className="flex items-center gap-3">
            <div className={`flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br ${shell.color} text-2xl shadow-lg`}>{shell.icon}</div>
            <div className="min-w-0">
              <p className="truncate text-lg font-bold">{shell.title}</p>
              <p className="truncate text-xs text-zinc-500">{shell.subtitle}</p>
            </div>
          </div>
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
            <div className={`flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br ${shell.color} text-sm font-bold`}>{(user?.username || 'S').slice(0, 1).toUpperCase()}</div>
            <div className="min-w-0"><p className="truncate text-sm font-medium">{user?.username}</p><p className="truncate text-xs text-zinc-500">{user?.staffViewOnly ? 'Read-only preview' : 'Staff member'}</p></div>
          </div>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-3">
          <p className="px-3 pb-2 pt-3 text-[11px] font-semibold uppercase tracking-[.22em] text-zinc-500">Workspace</p>
          {shell.items.filter((item) =>
            item.permission === 'portal.home'
            || user?.staffViewOnly
            || user?.staffPermissions?.includes(item.permission)
          ).map((item) => {
            const active = route === item.href || (item.href !== `/staff/${role}` && route.startsWith(`${item.href}/`));
            return (
              <Link key={item.id} href={item.href} onClick={() => setMobileOpen(false)} className={`group flex items-center gap-3 rounded-xl px-3 py-3 transition ${active ? 'bg-white/10 text-white shadow-sm' : 'text-zinc-400 hover:bg-white/5 hover:text-white'}`}>
                <span className="text-xl">{item.icon}</span>
                <div className="min-w-0 flex-1"><p className="text-sm font-medium">{item.label}</p><p className="truncate text-[11px] text-zinc-500">{item.description}</p></div>
                {item.id === 'staff-chat' && (unread > 0 || mentions > 0) && <span className="rounded-full bg-yellow-500 px-2 py-0.5 text-[10px] font-bold text-black">{(mentions || unread) > 99 ? '99+' : (mentions || unread)}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-zinc-800 p-3">
          {user?.staffViewOnly && (
            <button
              onClick={async () => {
                const response = await fetch('/api/admin/view-as', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ clear: true }) });
                if (response.ok) window.location.assign('/kingdom');
              }}
              className="mb-2 w-full rounded-lg border border-yellow-500/30 bg-yellow-500/5 px-3 py-2 text-left text-xs text-yellow-200"
            >
              Return to King’s Domain
            </button>
          )}
          <button
            onClick={async () => {
              await fetch('/api/auth/logout', { method: 'POST' });
              window.location.assign('/admin-login');
            }}
            className="w-full rounded-lg border border-zinc-800 px-3 py-2.5 text-sm text-zinc-400 hover:border-red-500/30 hover:text-red-300"
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-zinc-800 bg-zinc-950/95 px-4">
          <button onClick={() => setMobileOpen(true)} className="rounded-lg border border-zinc-800 px-3 py-2 lg:hidden">☰</button>
          <div className={`flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br ${shell.color}`}>{shell.icon}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{shell.title}</p><p className="truncate text-xs text-zinc-500">{route === `/staff/${role.replace('_', '-')}` ? 'Workspace home' : route}</p></div>
          <a href="https://www.migistus.com" className="rounded-lg border border-zinc-800 px-3 py-2 text-xs text-zinc-400 hover:text-white">Public Site</a>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

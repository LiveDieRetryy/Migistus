import { useEffect, useMemo, useState } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';

type Tab = 'overview' | 'staff' | 'roles' | 'approvals' | 'security' | 'operations';
type RoleKey = 'support' | 'supplier_reviewer' | 'operations' | 'finance' | 'marketing';

const ROLE_META: Record<RoleKey, { label: string; color: string; icon: string }> = {
  support: { label: 'Support', color: '#3b82f6', icon: '🎧' },
  supplier_reviewer: { label: 'Supplier Review', color: '#a855f7', icon: '🏭' },
  operations: { label: 'Operations', color: '#f59e0b', icon: '⚙️' },
  finance: { label: 'Finance', color: '#22c55e', icon: '💳' },
  marketing: { label: 'Marketing', color: '#ec4899', icon: '📢' },
};

const TABS: Array<[Tab, string]> = [
  ['overview', 'Overview'],
  ['staff', 'Staff & COC'],
  ['roles', 'Roles & Permissions'],
  ['approvals', 'Approvals'],
  ['security', 'Security'],
  ['operations', 'Background Operations'],
];

type PermissionMatrix = {
  tasks: Array<[string, string]>;
  permissions: Record<RoleKey, Record<string, boolean>>;
};

function depthOf(member: any, staff: any[]): number {
  const seen = new Set<number>();
  let supervisorId = member.supervisor_id;
  let depth = 0;
  while (supervisorId && depth < 20 && !seen.has(Number(supervisorId))) {
    seen.add(Number(supervisorId));
    const supervisor = staff.find((item) => Number(item.id) === Number(supervisorId));
    if (!supervisor) break;
    depth += 1;
    supervisorId = supervisor.supervisor_id;
  }
  return depth;
}

function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button
      type="button"
      onClick={onChange}
      className={`relative h-6 w-11 rounded-full transition ${checked ? 'bg-yellow-500' : 'bg-zinc-700'}`}
      aria-pressed={checked}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition ${checked ? 'left-5' : 'left-0.5'}`} />
    </button>
  );
}

export default function KingdomSystemStatus() {
  const [tab, setTab] = useState<Tab>('overview');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<Record<string, number>>({});
  const [readiness, setReadiness] = useState<any>(null);
  const [staff, setStaff] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<any[]>([]);
  const [securityEvents, setSecurityEvents] = useState<any[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [rolePermissions, setRolePermissions] = useState<PermissionMatrix>({
    tasks: [],
    permissions: {} as PermissionMatrix['permissions'],
  });
  const [backgroundJobs, setBackgroundJobs] = useState<any>({ runs: [], latest: [] });
  const [operationalControls, setOperationalControls] = useState<any>({ policies: [], checks: [], alerts: [] });
  const [staffPerformance, setStaffPerformance] = useState<any[]>([]);
  const [editingRole, setEditingRole] = useState<RoleKey | null>(null);
  const [permissionSearch, setPermissionSearch] = useState('');
  const [roleDraft, setRoleDraft] = useState<Record<string, boolean>>({});
  const [staffSearch, setStaffSearch] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [newStaff, setNewStaff] = useState({
    email: '', username: '', firstName: '', lastName: '', title: '',
    role: 'support', supervisorId: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const endpoints = [
        '/api/admin/system-status',
        '/api/admin/staff',
        '/api/admin/security-events',
        '/api/admin/approvals',
        '/api/admin/readiness',
        '/api/admin/staff-role-permissions',
        '/api/admin/background-jobs',
        '/api/admin/operational-controls',
        '/api/admin/staff-performance?days=30',
      ];
      const results = await Promise.all(endpoints.map((endpoint) => fetch(endpoint)));
      const bodies = await Promise.all(results.map((result) => result.json()));
      const failed = results.find((result) => !result.ok);
      if (failed) throw new Error(bodies[results.indexOf(failed)].error || 'Failed to load command center');
      setChecks(bodies[0].checks || {});
      setStaff(bodies[1].staff || []);
      setSecurityEvents(bodies[2].securityEvents || []);
      setAuditEvents(bodies[2].auditEvents || []);
      setActiveSessions(bodies[2].activeSessions || []);
      setApprovals(bodies[3].approvals || []);
      setReadiness(bodies[4]);
      setRolePermissions(bodies[5]);
      setBackgroundJobs(bodies[6] || { runs: [], latest: [] });
      setOperationalControls(bodies[7] || { policies: [], checks: [], alerts: [] });
      setStaffPerformance(bodies[8]?.staff || []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Failed to load command center');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const filteredStaff = useMemo(() => {
    const query = staffSearch.toLowerCase();
    return staff.filter((member) =>
      !query
      || String(member.username).toLowerCase().includes(query)
      || String(member.email).toLowerCase().includes(query)
      || String(member.role).toLowerCase().includes(query)
    );
  }, [staff, staffSearch]);

  const openRoleEditor = (role: RoleKey) => {
    setEditingRole(role);
    setPermissionSearch('');
    setRoleDraft({ ...(rolePermissions.permissions[role] || {}) });
  };

  const saveRolePermissions = async () => {
    if (!editingRole) return;
    const response = await fetch('/api/admin/staff-role-permissions', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: editingRole, permissions: roleDraft }),
    });
    const data = await response.json();
    if (!response.ok) {
      alert(data.error || 'Failed to save role permissions');
      return;
    }
    setEditingRole(null);
    await load();
  };

  const updateStaff = async (member: any, changes: Record<string, unknown>) => {
    const response = await fetch('/api/admin/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: member.id,
        role: member.role,
        active: member.active,
        supervisorId: member.supervisor_id,
        title: member.title,
        ...changes,
      }),
    });
    if (response.ok) await load();
  };

  return (
    <DashboardLayout>
      <Head><title>Kingdom Systems & Staff - MIGISTUS</title></Head>
      <main className="mx-auto max-w-7xl px-3 py-5 text-white md:px-6">
        <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-yellow-400">Master Admin Command Center</p>
            <h1 className="mt-1 text-3xl font-bold">Systems, Staff & Security</h1>
            <p className="mt-2 text-sm text-zinc-400">Roles, chain of command, approvals, and operational health.</p>
          </div>
          <button onClick={load} className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-semibold text-black">Refresh</button>
        </div>

        <div className="mb-6 flex gap-1 overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900 p-1">
          {TABS.map(([id, label]) => (
            <button
              key={id}
              onClick={() => setTab(id)}
              className={`whitespace-nowrap rounded-lg px-4 py-2.5 text-sm font-medium transition ${tab === id ? 'bg-zinc-700 text-white shadow' : 'text-zinc-400 hover:text-white'}`}
            >
              {label}
            </button>
          ))}
        </div>

        {error && <div className="mb-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300">{error}</div>}

        {tab === 'overview' && (
          <div className="space-y-5">
            <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {Object.entries(checks).map(([key, value]) => (
                <div key={key} className={`rounded-xl border p-4 ${Number(value) > 0 && /failed|exception|alerts/.test(key) ? 'border-red-500/30 bg-red-500/5' : 'border-zinc-800 bg-zinc-900/70'}`}>
                  <p className="text-3xl font-bold">{loading ? '…' : value}</p>
                  <p className="mt-1 text-sm capitalize text-zinc-400">{key.replace(/_/g, ' ')}</p>
                </div>
              ))}
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-lg font-semibold">Production readiness</h2>
              <div className="mt-4 grid gap-2 md:grid-cols-2">
                {Object.entries(readiness?.checks || {}).map(([key, value]) => {
                  const good = typeof value === 'boolean' ? value : true;
                  return (
                    <div key={key} className="flex items-center justify-between rounded-lg border border-zinc-800 bg-black/20 px-3 py-2.5 text-sm">
                      <span className="text-zinc-400">{key.replace(/([A-Z])/g, ' $1')}</span>
                      <span className={good ? 'text-green-400' : 'text-red-400'}>
                        {typeof value === 'boolean' ? (value ? 'Ready' : 'Missing') : String(value)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-lg font-semibold">Backup & restore verification</h2>
              <p className="mt-1 text-xs text-zinc-500">Record provider-side backup creation and restore drills. This does not claim a backup unless the Master Admin verifies it.</p>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {[
                  ['database_backup', 'Database backup available'],
                  ['restore_drill', 'Restore drill completed'],
                ].map(([type, label]) => {
                  const check = operationalControls.checks.find((item: any) => item.check_type === type);
                  return (
                    <div key={type} className="rounded-lg border border-zinc-800 bg-black/20 p-4">
                      <p className="font-medium">{label}</p>
                      <p className="mt-1 text-xs text-zinc-500">{check ? `Last checked ${new Date(check.checked_at).toLocaleString()} · ${check.status}` : 'Not verified'}</p>
                      <button
                        onClick={async () => {
                          const details = window.prompt('Verification notes or restore reference');
                          if (!details) return;
                          await fetch('/api/admin/operational-controls', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ action: 'record-check', checkType: type, label, status: 'ok', details: { note: details } }),
                          });
                          await load();
                        }}
                        className="mt-3 rounded bg-yellow-500 px-3 py-2 text-xs font-semibold text-black"
                      >
                        Record Verification
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        )}

        {tab === 'staff' && (
          <div className="grid gap-5 xl:grid-cols-[1.4fr_.8fr]">
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-semibold">Staff & Chain of Command</h2>
                  <p className="text-xs text-zinc-500">Assign roles, supervisors, status, and direct-report authority.</p>
                </div>
                <button onClick={() => setInviteOpen(true)} className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold">Invite Staff</button>
              </div>
              <input
                value={staffSearch}
                onChange={(event) => setStaffSearch(event.target.value)}
                placeholder="Search staff..."
                className="mt-4 w-full rounded-lg border border-zinc-700 bg-black/20 px-3 py-2 text-sm outline-none focus:border-yellow-500"
              />
              <div className="mt-4 space-y-2">
                {filteredStaff.slice().sort((a, b) => depthOf(a, staff) - depthOf(b, staff)).map((member) => (
                  <div key={member.id} className="rounded-xl border border-zinc-800 bg-black/20 p-4" style={{ marginLeft: Math.min(depthOf(member, staff), 5) * 18 }}>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <span>{member.is_master ? '👑' : '👤'}</span>
                          <p className="font-medium">{member.username}</p>
                          {member.provisional && <span className="rounded bg-yellow-500/10 px-2 py-0.5 text-xs text-yellow-300">Invited</span>}
                          {!member.active && <span className="rounded bg-red-500/10 px-2 py-0.5 text-xs text-red-300">Inactive</span>}
                        </div>
                        <p className="mt-1 text-xs text-zinc-500">{member.email} · {member.title || 'No title'}</p>
                        <p className="mt-1 text-xs text-zinc-500">Reports to {staff.find((candidate) => String(candidate.id) === String(member.supervisor_id))?.username || 'Master Admin'}</p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <select value={member.role} onChange={(event) => updateStaff(member, { role: event.target.value })} className="rounded-lg bg-zinc-800 px-3 py-2 text-sm">
                          {member.is_master && <option value="super_admin">Super Admin</option>}
                          {Object.entries(ROLE_META).map(([role, meta]) => <option key={role} value={role}>{meta.label}</option>)}
                        </select>
                        <select value={member.supervisor_id || ''} onChange={(event) => updateStaff(member, { supervisorId: event.target.value || null })} className="max-w-48 rounded-lg bg-zinc-800 px-3 py-2 text-sm">
                          <option value="">Master Admin</option>
                          {staff.filter((candidate) => candidate.id !== member.id && candidate.active).map((candidate) => (
                            <option key={candidate.id} value={candidate.id}>{candidate.username}</option>
                          ))}
                        </select>
                        <button onClick={() => updateStaff(member, { active: !member.active })} className={`rounded-lg border px-3 py-2 text-sm ${member.active ? 'border-red-500/30 text-red-300' : 'border-green-500/30 text-green-300'}`}>
                          {member.active ? 'Deactivate' : 'Activate'}
                        </button>
                        {!member.is_master && (
                          <button
                            onClick={async () => {
                              if (!confirm(`Remove ${member.username} from staff?`)) return;
                              const response = await fetch('/api/admin/staff-accounts', {
                                method: 'DELETE',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ userId: member.id }),
                              });
                              if (response.ok) await load();
                            }}
                            className="rounded-lg border border-zinc-700 px-3 py-2 text-sm text-zinc-300"
                          >
                            Remove
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-lg font-semibold">Hierarchy summary</h2>
              <div className="mt-4 space-y-3">
                {Object.entries(ROLE_META).map(([role, meta]) => {
                  const members = staff.filter((member) => member.role === role);
                  return (
                    <div key={role} className="flex items-center justify-between rounded-lg border border-zinc-800 p-3">
                      <div className="flex items-center gap-3"><span style={{ color: meta.color }}>{meta.icon}</span><span>{meta.label}</span></div>
                      <span className="text-sm text-zinc-400">{members.length} member{members.length === 1 ? '' : 's'}</span>
                    </div>
                  );
                })}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 xl:col-span-2">
              <h2 className="text-lg font-semibold">Staff performance · last 30 days</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="text-zinc-500"><tr><th className="p-2">Staff</th><th className="p-2">Role</th><th className="p-2">Tickets</th><th className="p-2">Resolved</th><th className="p-2">First response</th><th className="p-2">Replies</th><th className="p-2">Approvals</th><th className="p-2">Actions</th></tr></thead>
                  <tbody>
                    {staffPerformance.map((row) => (
                      <tr key={row.id} className="border-t border-zinc-800">
                        <td className="p-2 font-medium">{row.username}</td><td className="p-2 text-zinc-400">{row.role}</td>
                        <td className="p-2">{row.assigned_tickets}</td><td className="p-2">{row.resolved_tickets}</td>
                        <td className="p-2">{row.avg_first_response_minutes == null ? '—' : `${row.avg_first_response_minutes}m`}</td>
                        <td className="p-2">{row.replies}</td><td className="p-2">{row.approvals_decided}</td><td className="p-2">{row.audited_actions}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {tab === 'roles' && (
          <section>
            <div className="mb-4">
              <h2 className="text-xl font-semibold">Roles</h2>
              <p className="text-sm text-zinc-400">Edit the default permissions for each MIGISTUS staff role. Changes apply to every member assigned to that role.</p>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4">
                <div className="flex items-center gap-3"><span className="text-2xl">👑</span><div><p className="font-semibold">Master Admin</p><p className="text-xs text-zinc-500">Full authority · cannot be edited</p></div></div>
                <span className="rounded bg-yellow-500/10 px-3 py-1 text-xs text-yellow-300">Locked</span>
              </div>
              {(Object.keys(ROLE_META) as RoleKey[]).map((role) => {
                const meta = ROLE_META[role];
                const memberCount = staff.filter((member) => member.role === role).length;
                const enabled = Object.values(rolePermissions.permissions[role] || {}).filter(Boolean).length;
                return (
                  <button key={role} onClick={() => openRoleEditor(role)} className="flex w-full items-center gap-4 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 text-left transition hover:border-zinc-600">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full text-xl" style={{ background: `${meta.color}22`, color: meta.color }}>{meta.icon}</span>
                    <div className="min-w-0 flex-1"><p className="font-semibold">{meta.label}</p><p className="text-xs text-zinc-500">{enabled} permissions enabled · default MIGISTUS staff role</p></div>
                    <span className="text-sm text-zinc-500">{memberCount} member{memberCount === 1 ? '' : 's'}</span>
                    <span className="rounded bg-zinc-800 px-3 py-2 text-sm text-zinc-200">Edit Permissions</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {tab === 'approvals' && (
          <section className="space-y-3">
            {approvals.map((approval) => (
              <div key={approval.id} className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div><h3 className="font-semibold">{approval.action}</h3><p className="mt-1 text-sm text-zinc-400">{approval.reason}</p><p className="mt-1 text-xs text-zinc-500">Requested by {approval.requested_by_name}</p></div>
                  <span className={`h-fit rounded px-2 py-1 text-xs ${approval.status === 'approved' ? 'bg-green-500/10 text-green-300' : approval.status === 'rejected' ? 'bg-red-500/10 text-red-300' : 'bg-yellow-500/10 text-yellow-300'}`}>{approval.status}</span>
                </div>
                {approval.status === 'pending' && (
                  <div className="mt-4 flex gap-2">
                    {(['approved', 'rejected'] as const).map((decision) => (
                      <button
                        key={decision}
                        onClick={async () => {
                          const response = await fetch('/api/admin/approvals', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: approval.id, decision }) });
                          if (response.ok) await load();
                        }}
                        className={`rounded px-3 py-2 text-sm ${decision === 'approved' ? 'bg-green-600' : 'bg-red-600'}`}
                      >
                        {decision === 'approved' ? 'Approve' : 'Reject'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {approvals.length === 0 && <div className="rounded-xl border border-zinc-800 p-8 text-center text-zinc-500">No approval requests.</div>}
          </section>
        )}

        {tab === 'security' && (
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-lg font-semibold">Active staff sessions</h2>
              <div className="mt-4 space-y-2">
                {activeSessions.map((session) => (
                  <div key={session.id} className="flex justify-between gap-3 rounded-lg border border-zinc-800 p-3">
                    <div><p className="text-sm">{session.username} · {session.role}</p><p className="text-xs text-zinc-500">{session.ip_address || 'Unknown IP'} · expires {new Date(session.expires_at).toLocaleString()}</p></div>
                    <button onClick={async () => { await fetch('/api/admin/sessions', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: session.id }) }); await load(); }} className="text-sm text-red-300">Revoke</button>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
              <h2 className="text-lg font-semibold">Security events</h2>
              <div className="mt-4 max-h-[480px] space-y-2 overflow-y-auto">
                {securityEvents.map((event) => (
                  <div key={event.id} className="flex justify-between gap-3 border-b border-zinc-800 pb-2 text-sm">
                    <span>{event.username || 'System'} · {event.event_type}</span><span className="text-xs text-zinc-500">{event.severity} · {new Date(event.created_at).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 xl:col-span-2">
              <h2 className="text-lg font-semibold">Open operational alerts</h2>
              <div className="mt-4 space-y-2">
                {operationalControls.alerts.map((alert: any) => (
                  <div key={alert.id} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 p-3">
                    <div><p className="font-medium">{alert.title}</p><p className="text-xs text-zinc-500">{alert.description}</p></div>
                    <button
                      onClick={async () => {
                        await fetch('/api/admin/operational-controls', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ action: 'resolve-alert', id: alert.id }),
                        });
                        await load();
                      }}
                      className="rounded border border-green-500/30 px-3 py-1.5 text-xs text-green-300"
                    >
                      Resolve
                    </button>
                  </div>
                ))}
                {operationalControls.alerts.length === 0 && <p className="text-sm text-zinc-500">No unresolved alerts.</p>}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 xl:col-span-2">
              <h2 className="text-lg font-semibold">Retention policies</h2>
              <div className="mt-4 grid gap-3 md:grid-cols-2">
                {operationalControls.policies.map((policy: any) => (
                  <label key={policy.key} className="flex items-center justify-between gap-3 rounded-lg border border-zinc-800 p-3 text-sm">
                    <span className="capitalize">{policy.key.replace(/_/g, ' ')}</span>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={1}
                        max={3650}
                        defaultValue={policy.retention_days}
                        onBlur={async (event) => {
                          await fetch('/api/admin/operational-controls', {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ key: policy.key, retentionDays: Number(event.target.value), enabled: policy.enabled }),
                          });
                        }}
                        className="w-24 rounded bg-zinc-800 px-2 py-1 text-right"
                      />
                      <span className="text-xs text-zinc-500">days</span>
                    </div>
                  </label>
                ))}
              </div>
            </section>
            <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5 xl:col-span-2">
              <h2 className="text-lg font-semibold">Audit log</h2>
              <div className="mt-4 max-h-[520px] space-y-2 overflow-y-auto">
                {auditEvents.slice(0, 150).map((event) => (
                  <details key={event.id} className="rounded-lg border border-zinc-800 p-3">
                    <summary className="cursor-pointer text-sm">{event.username || 'System'} · {event.action} · <span className="text-zinc-500">{new Date(event.created_at).toLocaleString()}</span></summary>
                    <pre className="mt-3 overflow-x-auto text-xs text-zinc-400">{JSON.stringify(event.details, null, 2)}</pre>
                  </details>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'operations' && (
          <section className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-5">
            <h2 className="text-lg font-semibold">Background Operations</h2>
            <p className="mt-1 text-sm text-zinc-400">Recovery tools and status for provider-backed work.</p>
            <div className="mt-5 grid gap-3 md:grid-cols-3">
              <button onClick={async () => { await fetch('/api/admin/system-status', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'retry-failed-emails' }) }); await load(); }} className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-5 text-left"><p className="font-semibold text-yellow-200">Retry failed emails</p><p className="mt-1 text-xs text-zinc-400">Move failed queue items back to pending.</p></button>
              <button onClick={async () => { const response = await fetch('/api/admin/reconcile', { method: 'POST' }); const data = await response.json(); alert(response.ok ? `Checked ${data.checked} orders; ${data.mismatches.length} mismatches.` : data.error || 'Reconciliation failed'); }} className="rounded-xl border border-blue-500/30 bg-blue-500/5 p-5 text-left"><p className="font-semibold text-blue-200">Run Stripe reconciliation</p><p className="mt-1 text-xs text-zinc-400">Compare recent mixed-checkout records.</p></button>
              <div className="rounded-xl border border-zinc-800 bg-black/20 p-5"><p className="font-semibold">Cron</p><p className="mt-1 text-xs text-zinc-400">{readiness?.checks?.cronConfigured ? 'Configured' : 'Not configured'}</p></div>
            </div>
            <div className="mt-6">
              <h3 className="font-semibold">Recent runs</h3>
              <div className="mt-3 overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full min-w-[800px] text-left text-sm">
                  <thead className="bg-black/20 text-zinc-400"><tr><th className="p-3">Job</th><th className="p-3">Status</th><th className="p-3">Processed</th><th className="p-3">Duration</th><th className="p-3">Started</th><th className="p-3">Error</th></tr></thead>
                  <tbody>
                    {backgroundJobs.runs.slice(0, 50).map((run: any) => (
                      <tr key={run.id} className="border-t border-zinc-800">
                        <td className="p-3">{run.job_name}</td>
                        <td className={`p-3 ${run.status === 'failed' ? 'text-red-300' : 'text-green-300'}`}>{run.status}</td>
                        <td className="p-3">{run.processed_count || 0}</td>
                        <td className="p-3">{run.duration_ms || 0}ms</td>
                        <td className="p-3">{new Date(run.started_at).toLocaleString()}</td>
                        <td className="max-w-xs truncate p-3 text-red-300">{run.error_message || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {inviteOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
            <form
              onSubmit={async (event) => {
                event.preventDefault();
                const response = await fetch('/api/admin/staff-accounts', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...newStaff, supervisorId: newStaff.supervisorId || null }) });
                const data = await response.json();
                if (!response.ok) { alert(data.error || 'Failed to invite staff'); return; }
                setInviteOpen(false);
                await load();
              }}
              className="w-full max-w-xl rounded-2xl border border-zinc-700 bg-zinc-900 p-6 shadow-2xl"
            >
              <div className="flex items-start justify-between"><div><h2 className="text-xl font-semibold">Invite staff member</h2><p className="mt-1 text-xs text-zinc-400">A temporary password expires in 24 hours. MFA and password replacement are required.</p></div><button type="button" onClick={() => setInviteOpen(false)} className="text-xl text-zinc-400">×</button></div>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                <input required type="email" placeholder="Work email" value={newStaff.email} onChange={(event) => setNewStaff((value) => ({ ...value, email: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm sm:col-span-2" />
                <input required placeholder="Username" value={newStaff.username} onChange={(event) => setNewStaff((value) => ({ ...value, username: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm sm:col-span-2" />
                <input placeholder="First name" value={newStaff.firstName} onChange={(event) => setNewStaff((value) => ({ ...value, firstName: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm" />
                <input placeholder="Last name" value={newStaff.lastName} onChange={(event) => setNewStaff((value) => ({ ...value, lastName: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm" />
                <input placeholder="Job title" value={newStaff.title} onChange={(event) => setNewStaff((value) => ({ ...value, title: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm sm:col-span-2" />
                <select value={newStaff.role} onChange={(event) => setNewStaff((value) => ({ ...value, role: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm">{Object.entries(ROLE_META).map(([role, meta]) => <option key={role} value={role}>{meta.label}</option>)}</select>
                <select value={newStaff.supervisorId} onChange={(event) => setNewStaff((value) => ({ ...value, supervisorId: event.target.value }))} className="rounded-lg bg-zinc-800 px-3 py-2.5 text-sm"><option value="">Reports to Master Admin</option>{staff.map((member) => <option key={member.id} value={member.id}>{member.username}</option>)}</select>
              </div>
              <div className="mt-6 flex justify-end gap-2"><button type="button" onClick={() => setInviteOpen(false)} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm">Cancel</button><button type="submit" className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-semibold text-black">Send Invitation</button></div>
            </form>
          </div>
        )}

        {editingRole && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/75">
            <div className="h-full w-full max-w-xl overflow-y-auto border-l border-zinc-700 bg-zinc-900 p-6 shadow-2xl">
              <div className="flex items-start justify-between gap-4">
                <div><p className="text-xs uppercase tracking-widest text-zinc-500">Edit role</p><h2 className="mt-1 text-2xl font-bold">{ROLE_META[editingRole].label}</h2><p className="mt-2 text-sm text-zinc-400">These permissions apply to every staff member in this role unless an individual override is configured.</p></div>
                <button onClick={() => setEditingRole(null)} className="text-2xl text-zinc-400">×</button>
              </div>
              <input value={permissionSearch} onChange={(event) => setPermissionSearch(event.target.value)} placeholder="Search permissions..." className="mt-5 w-full rounded-lg border border-zinc-700 bg-black/20 px-3 py-2.5 text-sm outline-none focus:border-yellow-500" />
              <div className="mt-6">
                <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">Permissions</h3><button onClick={() => setRoleDraft(Object.fromEntries(rolePermissions.tasks.map(([permission]) => [permission, true])))} className="text-xs text-yellow-400">Enable all</button></div>
                <div className="space-y-2">
                  {rolePermissions.tasks.filter(([permission, label]) => `${permission} ${label}`.toLowerCase().includes(permissionSearch.toLowerCase())).map(([permission, label]) => (
                    <div key={permission} className="flex items-start justify-between gap-5 rounded-xl border border-zinc-800 bg-black/20 p-4">
                      <div><p className="font-medium">{label}</p><p className="mt-1 text-xs text-zinc-500">Controls access to {permission.replace(/_/g, ' ').replace('.', ' / ')}.</p></div>
                      <Toggle checked={roleDraft[permission] === true} onChange={() => setRoleDraft((current) => ({ ...current, [permission]: !current[permission] }))} />
                    </div>
                  ))}
                </div>
              </div>
              <div className="sticky bottom-0 mt-6 flex justify-end gap-2 border-t border-zinc-800 bg-zinc-900 pt-4">
                <button onClick={() => setEditingRole(null)} className="rounded-lg border border-zinc-700 px-4 py-2 text-sm">Cancel</button>
                <button onClick={saveRolePermissions} className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-semibold text-black">Save Permissions</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </DashboardLayout>
  );
}

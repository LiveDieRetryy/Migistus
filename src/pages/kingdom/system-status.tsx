import { useEffect, useState } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';

type Approval = {
  id: string;
  action: string;
  reason: string;
  status: string;
  requested_by_name: string;
  created_at: string;
};

type SecurityEvent = {
  id: number;
  username: string | null;
  event_type: string;
  severity: string;
  created_at: string;
};

export default function KingdomSystemStatus() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [checks, setChecks] = useState<Record<string, number>>({});
  const [staff, setStaff] = useState<any[]>([]);
  const [approvals, setApprovals] = useState<Approval[]>([]);
  const [securityEvents, setSecurityEvents] = useState<SecurityEvent[]>([]);
  const [auditEvents, setAuditEvents] = useState<any[]>([]);
  const [activeSessions, setActiveSessions] = useState<any[]>([]);
  const [readiness, setReadiness] = useState<any>(null);
  const [permissionMatrix, setPermissionMatrix] = useState<{
    tasks: Array<[string, string]>;
    defaults: Record<string, string[]>;
    overrides: Array<{ user_id: number; permission: string; allowed: boolean }>;
  }>({ tasks: [], defaults: {}, overrides: [] });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [statusRes, staffRes, securityRes, approvalRes, readinessRes, permissionsRes] = await Promise.all([
        fetch('/api/admin/system-status'),
        fetch('/api/admin/staff'),
        fetch('/api/admin/security-events'),
        fetch('/api/admin/approvals'),
        fetch('/api/admin/readiness'),
        fetch('/api/admin/staff-permissions'),
      ]);
      const responses = await Promise.all([
        statusRes.json(),
        staffRes.json(),
        securityRes.json(),
        approvalRes.json(),
        readinessRes.json(),
        permissionsRes.json(),
      ]);
      if (!statusRes.ok) throw new Error(responses[0].error || 'System status failed');
      setChecks(responses[0].checks || {});
      setStaff(responses[1].staff || []);
      setSecurityEvents(responses[2].securityEvents || []);
      setAuditEvents(responses[2].auditEvents || []);
      setActiveSessions(responses[2].activeSessions || []);
      setApprovals(responses[3].approvals || []);
      setReadiness(responses[4]);
      setPermissionMatrix(responses[5]);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Failed to load Kingdom controls');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const decideApproval = async (id: string, decision: 'approved' | 'rejected') => {
    const response = await fetch('/api/admin/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, decision }),
    });
    if (response.ok) await load();
  };

  return (
    <DashboardLayout>
      <Head><title>Kingdom Systems & Staff - MIGISTUS</title></Head>
      <main className="mx-auto max-w-7xl space-y-6 p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-yellow-400">Systems, Staff & Security</h1>
            <p className="text-zinc-400">Super Admin monitoring for role portals and background operations.</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={async () => {
                await fetch('/api/admin/system-status', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'retry-failed-emails' }),
                });
                await load();
              }}
              className="rounded-lg border border-yellow-500/40 px-4 py-2 text-yellow-300"
            >
              Retry Failed Emails
            </button>
            <button
              onClick={async () => {
                const response = await fetch('/api/admin/reconcile', { method: 'POST' });
                const data = await response.json();
                if (response.ok) {
                  alert(`Reconciliation checked ${data.checked} orders and found ${data.mismatches.length} mismatches.`);
                } else {
                  alert(data.error || 'Reconciliation failed');
                }
              }}
              className="rounded-lg border border-blue-500/40 px-4 py-2 text-blue-300"
            >
              Run Reconciliation
            </button>
            <button onClick={load} className="rounded-lg bg-yellow-500 px-4 py-2 font-semibold text-black">Refresh</button>
          </div>
        </div>

        {error && <div className="rounded border border-red-500/30 bg-red-500/10 p-4 text-red-300">{error}</div>}

        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Object.entries(checks).map(([key, value]) => (
            <div key={key} className={`rounded-xl border p-4 ${Number(value) > 0 && /failed|exception|alerts/.test(key) ? 'border-red-500/40 bg-red-500/5' : 'border-zinc-800 bg-zinc-900'}`}>
              <p className="text-2xl font-bold">{loading ? '…' : value}</p>
              <p className="text-sm capitalize text-zinc-400">{key.replace(/_/g, ' ')}</p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Production readiness</h2>
          <div className="mt-3 grid gap-2 md:grid-cols-2">
            {Object.entries(readiness?.checks || readiness || {}).map(([key, value]: [string, any]) => (
              <div key={key} className="rounded border border-zinc-800 p-3 text-sm">
                <span className="text-zinc-400">{key}: </span>
                <span>{typeof value === 'object' ? JSON.stringify(value) : String(value)}</span>
              </div>
            ))}
            {staff.length > 0 && (
              <div className="mt-5 border-t border-zinc-800 pt-5">
                <h3 className="font-semibold">Task assignments</h3>
                <p className="mt-1 text-xs text-zinc-500">Master Admin overrides only. “Default” follows the selected role; Allow or Deny applies per staff account.</p>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[700px] text-left text-xs">
                    <thead className="text-zinc-500">
                      <tr>
                        <th className="p-2">Task</th>
                        {staff.filter((member) => member.role !== 'super_admin').map((member) => (
                          <th key={member.id} className="p-2">{member.username}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {permissionMatrix.tasks.map(([permission, label]) => (
                        <tr key={permission} className="border-t border-zinc-800">
                          <td className="p-2 text-zinc-300">{label}</td>
                          {staff.filter((member) => member.role !== 'super_admin').map((member) => {
                            const override = permissionMatrix.overrides.find(
                              (item) => Number(item.user_id) === Number(member.id) && item.permission === permission
                            );
                            const defaultAllowed = (permissionMatrix.defaults[member.role] || []).includes(permission);
                            const value = override ? (override.allowed ? 'allow' : 'deny') : 'default';
                            return (
                              <td key={member.id} className="p-2">
                                <select
                                  value={value}
                                  onChange={async (event) => {
                                    const next = event.target.value;
                                    const response = await fetch('/api/admin/staff-permissions', {
                                      method: 'POST',
                                      headers: { 'Content-Type': 'application/json' },
                                      body: JSON.stringify({
                                        userId: member.id,
                                        permission,
                                        useDefault: next === 'default',
                                        allowed: next === 'allow',
                                      }),
                                    });
                                    if (response.ok) await load();
                                  }}
                                  className={`rounded px-2 py-1 ${value === 'deny' ? 'bg-red-950 text-red-200' : value === 'allow' ? 'bg-green-950 text-green-200' : 'bg-zinc-800 text-zinc-300'}`}
                                  title={`Role default: ${defaultAllowed ? 'allowed' : 'denied'}`}
                                >
                                  <option value="default">Default ({defaultAllowed ? 'Allow' : 'Deny'})</option>
                                  <option value="allow">Allow</option>
                                  <option value="deny">Deny</option>
                                </select>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Staff roles</h2>
          <div className="mt-3 space-y-2">
            {staff.map((member) => (
              <div key={member.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-zinc-800 p-3">
                <div>
                  <p className="font-medium">{member.username}</p>
                  <p className="text-xs text-zinc-500">{member.email}</p>
                </div>
                <div className="flex gap-2">
                  <select
                    value={member.role}
                    onChange={async (event) => {
                      const response = await fetch('/api/admin/staff', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: member.id, role: event.target.value, active: member.active }),
                      });
                      if (response.ok) await load();
                    }}
                    className="rounded bg-zinc-800 px-3 py-2 text-sm"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="support">Support</option>
                    <option value="supplier_reviewer">Supplier Reviewer</option>
                    <option value="operations">Operations</option>
                    <option value="finance">Finance</option>
                    <option value="marketing">Marketing</option>
                  </select>
                  <button
                    type="button"
                    onClick={async () => {
                      const response = await fetch('/api/admin/staff', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ userId: member.id, role: member.role, active: !member.active }),
                      });
                      if (response.ok) await load();
                    }}
                    className={`rounded px-3 py-2 text-sm ${member.active ? 'border border-red-500/40 text-red-300' : 'border border-green-500/40 text-green-300'}`}
                  >
                    {member.active ? 'Deactivate' : 'Activate'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Approval queue</h2>
          <div className="mt-3 space-y-3">
            {approvals.filter((item) => item.status === 'pending').map((item) => (
              <div key={item.id} className="rounded border border-zinc-800 p-4">
                <p className="font-medium">{item.action}</p>
                <p className="mt-1 text-sm text-zinc-400">{item.reason}</p>
                <p className="mt-1 text-xs text-zinc-500">Requested by {item.requested_by_name}</p>
                <div className="mt-3 flex gap-2">
                  <button onClick={() => decideApproval(item.id, 'approved')} className="rounded bg-green-600 px-3 py-2 text-sm">Approve</button>
                  <button onClick={() => decideApproval(item.id, 'rejected')} className="rounded bg-red-600 px-3 py-2 text-sm">Reject</button>
                </div>
              </div>
            ))}
            {approvals.every((item) => item.status !== 'pending') && <p className="text-sm text-zinc-500">No pending approvals.</p>}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Active staff sessions</h2>
          <div className="mt-3 space-y-2">
            {activeSessions.map((active) => (
              <div key={active.id} className="flex flex-wrap items-center justify-between gap-3 rounded border border-zinc-800 p-3 text-sm">
                <div>
                  <p>{active.username} · {active.role}</p>
                  <p className="text-xs text-zinc-500">
                    {active.ip_address || 'Unknown IP'} · Expires {new Date(active.expires_at).toLocaleString()}
                  </p>
                </div>
                <button
                  onClick={async () => {
                    const response = await fetch('/api/admin/sessions', {
                      method: 'DELETE',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ id: active.id }),
                    });
                    if (response.ok) await load();
                  }}
                  className="rounded border border-red-500/30 px-3 py-2 text-red-300"
                >
                  Revoke
                </button>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Admin audit trail</h2>
          <div className="mt-3 max-h-96 space-y-2 overflow-y-auto">
            {auditEvents.slice(0, 100).map((event) => (
              <div key={event.id} className="rounded border border-zinc-800 p-3 text-sm">
                <div className="flex justify-between gap-4">
                  <span className="font-medium">{event.username || 'System'} — {event.action}</span>
                  <span className="text-xs text-zinc-500">{new Date(event.created_at).toLocaleString()}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-500">{event.target_type}: {event.target_id}</p>
                <pre className="mt-2 overflow-x-auto text-xs text-zinc-400">{JSON.stringify(event.details, null, 2)}</pre>
              </div>
            ))}
            {auditEvents.length === 0 && <p className="text-sm text-zinc-500">No audited staff actions yet.</p>}
          </div>
        </section>

        <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
          <h2 className="text-xl font-semibold">Recent security events</h2>
          <div className="mt-3 space-y-2">
            {securityEvents.slice(0, 30).map((event) => (
              <div key={event.id} className="flex justify-between gap-4 border-b border-zinc-800 pb-2 text-sm">
                <span>{event.username || 'Unknown'} — {event.event_type}</span>
                <span className="text-zinc-500">{event.severity} · {new Date(event.created_at).toLocaleString()}</span>
              </div>
            ))}
            {securityEvents.length === 0 && <p className="text-sm text-zinc-500">No security events recorded.</p>}
          </div>
        </section>
      </main>
    </DashboardLayout>
  );
}

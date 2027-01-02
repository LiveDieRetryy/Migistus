import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';
import { useEffect, useState } from 'react';

export default function ProfileTrustPage() {
  const [data, setData] = useState<any>({ reports: [], appeals: [] });
  const [filter, setFilter] = useState('pending');
  const [notes, setNotes] = useState('');
  const [message, setMessage] = useState('');
  const load = async () => {
    const response = await fetch('/api/admin/profile-trust', { credentials: 'include' });
    const payload = await response.json();
    if (response.ok) setData(payload); else setMessage(payload.error || 'Unable to load profile safety queue');
  };
  useEffect(() => { load(); }, []);
  const update = async (reportId: number, status: string) => {
    const response = await fetch('/api/admin/profile-trust', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportId, status, notes, actionTaken: status === 'resolved' ? 'reviewed' : 'dismissed' }),
    });
    const payload = await response.json();
    setMessage(response.ok ? 'Report updated.' : payload.error || 'Unable to update report');
    if (response.ok) { setNotes(''); load(); }
  };
  const reviewAppeal = async (appealId: number, appealStatus: 'accepted' | 'rejected') => {
    const response = await fetch('/api/admin/profile-trust', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ appealId, appealStatus, notes }),
    });
    const payload = await response.json();
    setMessage(response.ok ? 'Appeal reviewed.' : payload.error || 'Unable to review appeal');
    if (response.ok) { setNotes(''); load(); }
  };
  const reports = data.reports.filter((report: any) => filter === 'all' || report.status === filter);
  return <DashboardLayout><Head><title>Profile Trust Queue - Kingdom</title></Head><main className="min-h-screen bg-zinc-950 p-6 text-white">
    <div className="flex flex-wrap items-end justify-between gap-4"><div><h1 className="text-3xl font-black">Profile Trust Queue</h1><p className="mt-2 text-zinc-400">Review profile, supplier, gallery, Q&A, party, and event safety reports.</p></div><select value={filter} onChange={(event) => setFilter(event.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2"><option value="pending">Pending</option><option value="appealed">Appealed</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="dismissed">Dismissed</option><option value="all">All</option></select></div>
    {message && <div role="status" className="mt-5 rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-4 text-yellow-200">{message}</div>}
    <div className="mt-8 grid gap-8 xl:grid-cols-[1.4fr_.6fr]"><section className="space-y-4">{reports.map((report: any) => <article key={report.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-yellow-500">{report.target_type} #{report.target_id}</p><h2 className="mt-1 text-xl font-bold capitalize">{report.reason.replaceAll('_', ' ')}</h2>    <p className="mt-1 text-xs text-zinc-500">Reported by {report.reporter_name} · {new Date(report.created_at).toLocaleString()}</p></div><div className="flex gap-2"><span className="rounded bg-zinc-800 px-3 py-1 text-xs capitalize">{report.severity}</span><span className="rounded bg-zinc-800 px-3 py-1 text-xs capitalize">{report.status}</span></div></div><p className="mt-5 whitespace-pre-wrap text-sm text-zinc-300">{report.description}</p>{report.reviewer_notes && <div className="mt-4 rounded-lg bg-zinc-950/50 p-3 text-sm"><strong>Prior notes:</strong> {report.reviewer_notes}</div>}<textarea value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Review notes / decision rationale" rows={3} className="mt-5 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3" /><div className="mt-3 flex flex-wrap gap-2"><button onClick={() => update(report.id, 'investigating')} className="rounded-lg bg-blue-600 px-4 py-2 font-bold">Investigate</button><button onClick={() => update(report.id, 'resolved')} className="rounded-lg bg-green-600 px-4 py-2 font-bold">Resolve</button><button onClick={() => update(report.id, 'dismissed')} className="rounded-lg bg-zinc-700 px-4 py-2 font-bold">Dismiss</button></div></article>)}{!reports.length && <p className="rounded-xl border border-zinc-800 p-8 text-center text-zinc-500">No reports in this view.</p>}</section>    <aside className="h-fit rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Recent appeals</h2><div className="mt-4 space-y-4">{data.appeals.map((appeal: any) => <div key={appeal.id} className="rounded-lg bg-zinc-950/50 p-4"><p className="text-sm font-semibold">{appeal.submitter_name} appealed report #{appeal.report_id}</p><p className="mt-2 text-sm text-zinc-400">{appeal.reason}</p><p className="mt-2 text-xs capitalize text-yellow-400">{appeal.status}</p>{appeal.status === 'pending' && <div className="mt-3 flex gap-2"><button onClick={() => reviewAppeal(appeal.id, 'accepted')} className="rounded bg-green-600 px-3 py-1 text-sm font-bold">Accept</button><button onClick={() => reviewAppeal(appeal.id, 'rejected')} className="rounded bg-zinc-700 px-3 py-1 text-sm">Reject</button></div>}</div>)}{!data.appeals.length && <p className="text-sm text-zinc-500">No appeals submitted.</p>}</div></aside></div>
  </main></DashboardLayout>;
}

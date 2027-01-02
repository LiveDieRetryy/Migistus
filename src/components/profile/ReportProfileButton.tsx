import { useState } from 'react';

const reasons = [
  ['impersonation', 'Impersonation'],
  ['harassment', 'Harassment or abuse'],
  ['spam', 'Spam'],
  ['fraud', 'Fraud or deceptive claims'],
  ['unsafe-link', 'Unsafe link or attachment'],
  ['misleading-content', 'Misleading content'],
  ['privacy', 'Privacy violation'],
  ['other', 'Other'],
];

export default function ReportProfileButton({ targetType, targetId, label = 'Report' }: {
  targetType: 'user' | 'supplier' | 'gallery' | 'post' | 'party' | 'event' | 'proposal' | 'supplier_question';
  targetId: number;
  label?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('other');
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const submit = async () => {
    setBusy(true);
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'report', targetType, targetId, reason, description }),
    });
    const data = await response.json();
    setBusy(false);
    setMessage(response.ok ? 'Report submitted for staff review.' : data.error || 'Unable to submit report');
    if (response.ok) setTimeout(() => { setOpen(false); setMessage(''); setDescription(''); }, 1200);
  };
  return <>
    <button onClick={() => setOpen(true)} className="rounded-lg border border-red-500/30 px-3 py-2 text-xs font-semibold text-red-300 hover:bg-red-500/10">{label}</button>
    {open && <div role="dialog" aria-modal="true" aria-labelledby="report-title" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-zinc-700 bg-zinc-900 p-6 text-white">
        <h2 id="report-title" className="text-xl font-bold">Report for review</h2>
        <p className="mt-2 text-sm text-zinc-400">Reports are confidential and reviewed by authorized staff. Do not include passwords or payment data.</p>
        <select value={reason} onChange={(event) => setReason(event.target.value)} className="mt-5 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3">{reasons.map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select>
        <textarea value={description} onChange={(event) => setDescription(event.target.value)} minLength={10} rows={5} placeholder="Describe the issue and why it violates community expectations." className="mt-4 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
        {message && <p role="status" className="mt-3 text-sm text-yellow-300">{message}</p>}
        <div className="mt-5 flex justify-end gap-3"><button onClick={() => setOpen(false)} className="rounded-lg px-4 py-2 text-zinc-300">Cancel</button><button disabled={busy || description.trim().length < 10} onClick={submit} className="rounded-lg bg-red-600 px-5 py-2 font-bold disabled:opacity-50">{busy ? 'Submitting...' : 'Submit Report'}</button></div>
      </div>
    </div>}
  </>;
}

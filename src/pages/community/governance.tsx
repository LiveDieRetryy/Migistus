import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';

export default function GuildGovernancePage() {
  const [proposals, setProposals] = useState<any[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', proposalType: 'suggestion', durationDays: 7 });
  const load = async () => {
    const response = await fetch('/api/guild/governance', { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to load proposals');
    else setProposals(data.proposals || []);
  };
  useEffect(() => { load(); }, []);
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/guild/governance/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setError(data.error || 'Unable to create proposal');
    setShowForm(false); load();
  };
  const vote = async (proposalId: number, choice: 'yes' | 'no') => {
    const response = await fetch('/api/guild/governance/vote', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ proposalId, choice }) });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to vote');
    else load();
  };
  return <>
    <Head><title>Guild Proposals - MIGISTUS</title></Head><MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white"><div className="mx-auto max-w-5xl">
      <div className="flex items-end justify-between gap-4"><div><Link href="/community" className="text-sm text-yellow-400">← Guild Hall</Link><h1 className="mt-2 text-4xl font-black">Guild Proposals</h1><p className="mt-2 text-zinc-400">Guildmates can propose community improvements. Results inform decisions; operational and security decisions remain with MIGISTUS staff.</p></div><button onClick={() => setShowForm(!showForm)} className="rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black">Create Proposal</button></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}
      {showForm && <form onSubmit={create} className="mt-6 space-y-4 rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6"><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={5} placeholder="Proposal title" className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={20} rows={6} placeholder="Describe the proposal, intended benefit, and any risks." className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><div className="grid gap-3 sm:grid-cols-2"><select value={form.proposalType} onChange={(e) => setForm({ ...form, proposalType: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option value="suggestion">Community suggestion</option><option value="event">Event idea</option><option value="policy">Community policy</option><option value="feature">Feature request</option></select><select value={form.durationDays} onChange={(e) => setForm({ ...form, durationDays: Number(e.target.value) })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option value={3}>3-day vote</option><option value={7}>7-day vote</option><option value={14}>14-day vote</option><option value={30}>30-day vote</option></select></div><button disabled={busy} className="rounded-lg bg-yellow-500 px-6 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Publishing...' : 'Publish Proposal'}</button></form>}
      <div className="mt-8 space-y-5">{proposals.map((proposal) => { const total = Number(proposal.yes_votes) + Number(proposal.no_votes); const yes = total ? Math.round(Number(proposal.yes_votes) / total * 100) : 0; return <article key={proposal.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs uppercase tracking-widest text-yellow-500">{proposal.proposal_type}</p><h2 className="mt-1 text-2xl font-bold">{proposal.title}</h2><p className="mt-1 text-xs text-zinc-500">Proposed by {proposal.author_name} · closes {new Date(proposal.closes_at).toLocaleString()}</p></div><span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${proposal.status === 'open' ? 'bg-blue-500/10 text-blue-300' : proposal.status === 'passed' ? 'bg-green-500/10 text-green-300' : 'bg-red-500/10 text-red-300'}`}>{proposal.status}</span></div><p className="mt-5 whitespace-pre-wrap text-zinc-300">{proposal.description}</p><div className="mt-5"><div className="flex justify-between text-sm"><span className="text-green-400">{proposal.yes_votes} yes</span><span className="text-red-400">{proposal.no_votes} no</span></div><div className="mt-2 flex h-3 overflow-hidden rounded-full bg-red-500/30"><div className="bg-green-500" style={{ width: `${yes}%` }} /></div></div>{proposal.status === 'open' && <div className="mt-5 flex gap-3"><button onClick={() => vote(proposal.id, 'yes')} className={`rounded-lg px-5 py-2 font-bold ${proposal.my_vote === 'yes' ? 'bg-green-600' : 'bg-zinc-800 text-green-300'}`}>Yes</button><button onClick={() => vote(proposal.id, 'no')} className={`rounded-lg px-5 py-2 font-bold ${proposal.my_vote === 'no' ? 'bg-red-600' : 'bg-zinc-800 text-red-300'}`}>No</button></div>}</article>; })}{!proposals.length && <p className="rounded-xl border border-zinc-800 p-8 text-center text-zinc-500">No proposals yet.</p>}</div>
    </div></main>
  </>;
}

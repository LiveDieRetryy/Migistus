import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';

export default function GuildMentorsPage() {
  const [data, setData] = useState<any>({ mentors: [], requests: [], mine: null });
  const [error, setError] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ headline: '', bio: '', expertise: '', acceptingRequests: true, maxActiveMentees: 3 });
  const load = async () => {
    const response = await fetch('/api/guild/mentors', { credentials: 'include' });
    const payload = await response.json();
    if (!response.ok) return setError(payload.error || 'Unable to load Guild Guides');
    setData(payload);
    if (payload.mine) setForm({ headline: payload.mine.headline, bio: payload.mine.bio, expertise: (payload.mine.expertise || []).join(', '), acceptingRequests: payload.mine.accepting_requests, maxActiveMentees: payload.mine.max_active_mentees });
  };
  useEffect(() => { load(); }, []);
  const save = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/guild/mentors/profile', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...form, expertise: form.expertise.split(',').map((value) => value.trim()).filter(Boolean) }) });
    const payload = await response.json();
    setBusy(false);
    if (!response.ok) return setError(payload.error || 'Unable to save Guide profile');
    setEditing(false); load();
  };
  const request = async (mentorId: number) => {
    const message = window.prompt('Introduce yourself and say what you would like help with.') || '';
    const response = await fetch('/api/guild/mentors/request', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mentorId, message }) });
    const payload = await response.json();
    if (!response.ok) setError(payload.error || 'Unable to request mentorship');
    else load();
  };
  const respond = async (mentorshipId: number, action: string) => {
    const response = await fetch('/api/guild/mentors/respond', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mentorshipId, action }) });
    const payload = await response.json();
    if (!response.ok) setError(payload.error || 'Unable to update mentorship');
    else load();
  };
  return <>
    <Head><title>Guild Guides - MIGISTUS</title></Head><MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white"><div className="mx-auto max-w-6xl">
      <div className="flex items-end justify-between gap-4"><div><Link href="/community" className="text-sm text-yellow-400">← Guild Hall</Link><h1 className="mt-2 text-4xl font-black">Guild Guides</h1><p className="mt-2 text-zinc-400">Experienced members can help newcomers learn products, guild participation, voting, and fulfillment.</p></div><button onClick={() => setEditing(!editing)} className="rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black">{data.mine ? 'Edit My Guide Profile' : 'Become a Guide'}</button></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}
      {editing && <form onSubmit={save} className="mt-6 grid gap-4 rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6 md:grid-cols-2"><input value={form.headline} onChange={(e) => setForm({ ...form, headline: e.target.value })} required minLength={5} placeholder="Guide headline" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3 md:col-span-2" /><textarea value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} required minLength={20} rows={5} placeholder="How can you help new guild members?" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3 md:col-span-2" /><input value={form.expertise} onChange={(e) => setForm({ ...form, expertise: e.target.value })} required placeholder="Expertise, separated by commas" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><input type="number" min={1} max={10} value={form.maxActiveMentees} onChange={(e) => setForm({ ...form, maxActiveMentees: Number(e.target.value) })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><label className="flex items-center gap-3 md:col-span-2"><input type="checkbox" checked={form.acceptingRequests} onChange={(e) => setForm({ ...form, acceptingRequests: e.target.checked })} /> Accepting new requests</label><button disabled={busy} className="rounded-lg bg-yellow-500 py-3 font-bold text-black md:col-span-2 disabled:opacity-50">{busy ? 'Saving...' : 'Save Guide Profile'}</button></form>}
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]"><section><h2 className="text-2xl font-bold">Available Guides</h2><div className="mt-5 grid gap-4 sm:grid-cols-2">{data.mentors.map((mentor: any) => <article key={mentor.user_id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="flex items-center gap-4"><div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-zinc-800">{mentor.avatar ? <img src={mentor.avatar} alt="" className="h-full w-full object-cover" /> : '🧭'}</div><div><h3 className="font-bold">{mentor.username}</h3><p className="text-xs text-zinc-500">{mentor.active_mentees}/{mentor.max_active_mentees} active mentees</p></div></div><h4 className="mt-4 font-semibold text-yellow-300">{mentor.headline}</h4><p className="mt-2 text-sm text-zinc-400">{mentor.bio}</p><div className="mt-4 flex flex-wrap gap-2">{(mentor.expertise || []).map((item: string) => <span key={item} className="rounded-full border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs">{item}</span>)}</div><button disabled={mentor.my_status === 'requested' || mentor.my_status === 'active'} onClick={() => request(mentor.user_id)} className="mt-5 w-full rounded-lg bg-zinc-800 py-2 font-semibold disabled:text-zinc-500">{mentor.my_status === 'requested' ? 'Request sent' : mentor.my_status === 'active' ? 'Mentorship active' : 'Request a Guide'}</button></article>)}</div></section>
      <aside className="h-fit rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><h2 className="text-xl font-bold">My mentorships</h2><div className="mt-4 space-y-4">{data.requests.map((item: any) => <div key={item.id} className="rounded-lg bg-zinc-950/50 p-4"><p className="font-semibold">{item.mentor_name} → {item.mentee_name}</p><p className="mt-1 text-xs capitalize text-yellow-400">{item.status}</p>{item.message && <p className="mt-2 text-sm text-zinc-400">{item.message}</p>}{item.status === 'requested' && <div className="mt-3 flex gap-2"><button onClick={() => respond(item.id, 'accept')} className="rounded bg-green-600 px-3 py-1 text-sm font-bold">Accept</button><button onClick={() => respond(item.id, 'decline')} className="rounded bg-zinc-700 px-3 py-1 text-sm">Decline</button></div>}{item.status === 'active' && <button onClick={() => respond(item.id, 'complete')} className="mt-3 rounded bg-yellow-500 px-3 py-1 text-sm font-bold text-black">Mark complete</button>}</div>)}{!data.requests.length && <p className="text-sm text-zinc-500">No mentorship requests yet.</p>}</div></aside></div>
    </div></main>
  </>;
}

import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';

export default function GuildPartiesPage() {
  const [parties, setParties] = useState<any[]>([]);
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', description: '', category: 'general', visibility: 'public', icon: '🛡️' });
  const load = async () => {
    const response = await fetch('/api/guild/parties', { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to load parties');
    else setParties(data.parties || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, []);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setCreating(true);
    const response = await fetch('/api/guild/parties/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setCreating(false);
    if (!response.ok) return setError(data.error || 'Unable to create party');
    setForm({ name: '', description: '', category: 'general', visibility: 'public', icon: '🛡️' });
    load();
  };
  return <>
    <Head><title>Guild Parties - MIGISTUS</title></Head>
    <MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><Link href="/community" className="text-sm text-yellow-400">← Guild Hall</Link><h1 className="mt-2 text-4xl font-black">Guild Parties</h1><p className="mt-2 text-zinc-400">Find smaller communities around shared products, interests, locations, or goals.</p></div><div className="text-sm text-zinc-500">A party member earns contribution points for useful discussion.</div></div>
        {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_.7fr]">
          <section>
            {loading ? <p className="text-zinc-400">Loading parties...</p> : (
              <div className="grid gap-4 sm:grid-cols-2">
                {parties.map((party) => <article key={party.id} className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                  <div className="flex items-start gap-4"><span className="text-4xl">{party.icon}</span><div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-widest text-yellow-500">{party.category}</p><h2 className="mt-1 truncate text-xl font-bold">{party.name}</h2></div></div>
                  <p className="mt-4 line-clamp-3 text-sm text-zinc-400">{party.description}</p>
                  <div className="mt-5 flex items-center justify-between"><span className="text-sm text-zinc-500">{party.member_count} members · {party.visibility}</span><Link href={`/community/parties/${party.id}`} className="rounded-lg bg-zinc-800 px-4 py-2 font-semibold">{party.my_status === 'active' ? 'Enter party' : party.my_status === 'pending' ? 'Pending' : 'View party'}</Link></div>
                </article>)}
                {!parties.length && <p className="col-span-full rounded-xl border border-zinc-800 p-8 text-center text-zinc-400">No parties yet. Raise the first banner.</p>}
              </div>
            )}
          </section>
          <aside className="h-fit rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6">
            <h2 className="text-xl font-bold">Create a party</h2>
            <p className="mt-2 text-sm text-zinc-400">Leaders can create up to five active parties.</p>
            <form onSubmit={submit} className="mt-5 space-y-4">
              <div className="grid grid-cols-[80px_1fr] gap-3"><input aria-label="Party icon" value={form.icon} onChange={(e) => setForm({ ...form, icon: e.target.value })} maxLength={4} className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3 text-center text-xl" /><input aria-label="Party name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required minLength={3} placeholder="Party name" className="rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3" /></div>
              <select aria-label="Party category" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3"><option value="general">General</option><option value="collecting">Collecting</option><option value="gaming">Gaming</option><option value="product-interest">Product interest</option><option value="region">Region</option><option value="learning">Learning</option></select>
              <textarea aria-label="Party description" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={10} rows={5} placeholder="What is this party gathering around?" className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3" />
              <select aria-label="Party visibility" value={form.visibility} onChange={(e) => setForm({ ...form, visibility: e.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-3"><option value="public">Public — anyone can join</option><option value="private">Private — request approval</option></select>
              <button disabled={creating} className="w-full rounded-lg bg-yellow-500 py-3 font-bold text-black disabled:opacity-50">{creating ? 'Raising banner...' : 'Create Party'}</button>
            </form>
          </aside>
        </div>
      </div>
    </main>
  </>;
}

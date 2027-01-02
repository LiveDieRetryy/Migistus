import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export default function GuildPartyPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [party, setParty] = useState<any>(null);
  const [content, setContent] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    if (!router.query.id) return;
    const response = await fetch(`/api/guild/parties/${router.query.id}`, { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to load party');
    else setParty(data.party);
  };
  useEffect(() => { if (router.isReady) load(); }, [router.isReady, router.query.id]);
  const action = async (suffix: string, body: object = {}) => {
    setBusy(true);
    const response = await fetch(`/api/guild/parties/${router.query.id}/${suffix}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setError(data.error || 'Party action failed');
    setError('');
    setContent('');
    await load();
  };
  const post = (event: FormEvent) => { event.preventDefault(); action('post', { content }); };
  const manage = async (userId: number, manageAction: string) => {
    const response = await fetch(`/api/guild/parties/${router.query.id}/manage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, action: manageAction }),
    });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to manage member');
    else await load();
  };
  return <>
    <Head><title>{party?.name ? `${party.name} - ` : ''}Guild Party - MIGISTUS</title></Head>
    <MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-6xl">
        <Link href="/community/parties" className="text-sm text-yellow-400">← All parties</Link>
        {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}
        {!party ? <p className="mt-10 text-zinc-400">Loading party...</p> : <>
          <header className="mt-6 rounded-2xl border border-yellow-500/20 bg-zinc-900 p-7">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div className="flex gap-4"><span className="text-5xl">{party.icon}</span><div><p className="text-xs uppercase tracking-[.2em] text-yellow-500">{party.category}</p><h1 className="mt-1 text-3xl font-black">{party.name}</h1><p className="mt-2 max-w-3xl text-zinc-400">{party.description}</p></div></div><div className="text-right"><p className="text-sm text-zinc-500">{party.member_count} members</p>{party.membership?.status !== 'active' && <button disabled={busy || party.membership?.status === 'pending'} onClick={() => action('join')} className="mt-3 rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black disabled:opacity-50">{party.membership?.status === 'pending' ? 'Request pending' : 'Join party'}</button>}</div></div>
          </header>
          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
            <section>
              {party.membership?.status === 'active' && <form onSubmit={post} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"><textarea aria-label="Party message" value={content} onChange={(e) => setContent(e.target.value)} required minLength={3} maxLength={5000} rows={4} placeholder={`Share with ${party.name}...`} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><div className="mt-3 flex justify-end"><button disabled={busy} className="rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black disabled:opacity-50">{busy ? 'Posting...' : 'Post to Party'}</button></div></form>}
              <div className="mt-5 space-y-4">
                {party.posts?.map((post: any) => <article key={post.id} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"><div className="flex items-center gap-3"><div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-zinc-800">{post.avatar ? <img src={post.avatar} alt="" className="h-full w-full object-cover" /> : '👤'}</div><div><p className="font-semibold">{post.username}</p><p className="text-xs text-zinc-500">{new Date(post.created_at).toLocaleString()}</p></div></div><p className="mt-4 whitespace-pre-wrap text-zinc-200">{post.content}</p></article>)}
                {!party.posts?.length && <p className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-8 text-center text-zinc-500">{party.membership?.status === 'active' ? 'Start the party discussion.' : 'Join this party to see its discussion.'}</p>}
              </div>
            </section>
            <aside className="rounded-xl border border-zinc-800 bg-zinc-900 p-5"><h2 className="font-bold">Party roster</h2><div className="mt-4 space-y-4">{party.members?.map((member: any) => <div key={member.user_id} className="rounded-lg bg-zinc-950/40 p-3"><div className="flex items-center gap-3"><div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-zinc-800">{member.avatar ? <img src={member.avatar} alt="" className="h-full w-full object-cover" /> : '👤'}</div><div className="min-w-0 flex-1 truncate">{member.username}{member.user_id === user?.id && <span className="text-zinc-500"> (you)</span>}</div><span className="text-xs capitalize text-yellow-500">{member.role}</span></div>{['owner', 'coordinator'].includes(party.membership?.role) && member.user_id !== user?.id && <div className="mt-3 flex flex-wrap gap-2">{member.status === 'pending' ? <><button onClick={() => manage(member.user_id, 'approve')} className="rounded bg-green-600 px-2 py-1 text-xs">Approve</button><button onClick={() => manage(member.user_id, 'decline')} className="rounded bg-zinc-700 px-2 py-1 text-xs">Decline</button></> : <><button onClick={() => manage(member.user_id, member.role === 'member' ? 'promote' : 'demote')} className="rounded bg-zinc-700 px-2 py-1 text-xs">{member.role === 'member' ? 'Promote' : 'Demote'}</button><button onClick={() => manage(member.user_id, 'remove')} className="rounded bg-red-900/50 px-2 py-1 text-xs text-red-200">Remove</button></>}</div>}</div>)}</div></aside>
          </div>
        </>}
      </div>
    </main>
  </>;
}

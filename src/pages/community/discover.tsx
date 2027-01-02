import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';

export default function ProfileDiscoveryPage() {
  const { isAuthenticated } = useAuth();
  const [type, setType] = useState<'user' | 'supplier'>('user');
  const [search, setSearch] = useState('');
  const [interest, setInterest] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const load = async () => {
    setLoading(true);
    const params = new URLSearchParams({ type, search, interest });
    const response = await fetch(`/api/profiles/discover?${params}`);
    const data = await response.json();
    setResults(type === 'supplier' ? data.suppliers || [] : data.members || []);
    setLoading(false);
  };
  useEffect(() => { load(); }, [type]);
  useEffect(() => {
    if (isAuthenticated) fetch('/api/profiles/trust?action=recommendations', { credentials: 'include' }).then(async (response) => {
      if (response.ok) setRecommendations((await response.json()).recommendations || []);
    });
  }, [isAuthenticated]);
  const submit = (event: FormEvent) => { event.preventDefault(); load(); };
  return <>
    <Head><title>Guild Discovery - MIGISTUS</title></Head><MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white"><div className="mx-auto max-w-7xl">
      <Link href="/community" className="text-sm text-yellow-400">← Guild Hall</Link>
      <h1 className="mt-2 text-4xl font-black">Discover the Guild</h1>
      <p className="mt-2 text-zinc-400">Find members, specialties, communities, and trusted suppliers by shared interests.</p>
      <div className="mt-7 flex flex-wrap gap-2"><button onClick={() => setType('user')} className={`rounded-lg px-5 py-2 font-bold ${type === 'user' ? 'bg-yellow-500 text-black' : 'bg-zinc-800'}`}>Members</button><button onClick={() => setType('supplier')} className={`rounded-lg px-5 py-2 font-bold ${type === 'supplier' ? 'bg-yellow-500 text-black' : 'bg-zinc-800'}`}>Suppliers</button></div>
      <form onSubmit={submit} className="mt-5 grid gap-3 rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:grid-cols-[1fr_240px_auto]"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${type === 'supplier' ? 'supplier names and stories' : 'members and bios'}`} className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3" /><input value={interest} onChange={(e) => setInterest(e.target.value)} placeholder="Interest or specialty" className="rounded-lg border border-zinc-700 bg-zinc-800 px-4 py-3" /><button className="rounded-lg bg-yellow-500 px-6 py-3 font-bold text-black">Search</button></form>
      {recommendations.length > 0 && <section className="mt-8 rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-6"><h2 className="text-2xl font-bold">Recommended for you</h2><p className="mt-1 text-sm text-zinc-400">Every recommendation includes the reason it was selected.</p><div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{recommendations.slice(0, 8).map((item) => <Recommendation key={`${item.kind}-${item.id}`} item={item} />)}</div></section>}
      {loading ? <p className="mt-8 text-zinc-400">Searching...</p> : <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{results.map((item) => type === 'supplier' ? <SupplierResult key={item.id} item={item} /> : <MemberResult key={item.id} item={item} />)}{!results.length && <p className="col-span-full rounded-xl border border-zinc-800 p-8 text-center text-zinc-500">No profiles matched those filters.</p>}</div>}
    </div></main>
  </>;
}

function Recommendation({ item }: { item: any }) {
  const href = item.kind === 'supplier'
    ? `/supplier/${item.metadata?.slug}`
    : item.kind === 'party'
      ? `/community/parties/${item.id}`
      : item.kind === 'event'
        ? `/community/events?event=${item.id}`
        : `/account/profile/${String(item.name).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
  return <Link href={href} className="rounded-xl border border-zinc-800 bg-zinc-900 p-4"><p className="text-xs uppercase tracking-widest text-yellow-500">{item.kind}</p><h3 className="mt-2 font-bold">{item.name}</h3><p className="mt-2 text-sm text-zinc-400">{item.reason}</p></Link>;
}

function MemberResult({ item }: { item: any }) {
  const slug = String(item.username).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="flex items-center gap-4"><div className="h-14 w-14 overflow-hidden rounded-full bg-zinc-800">{item.avatar ? <img src={item.avatar} alt="" className="h-full w-full object-cover" /> : null}</div><div><h2 className="font-bold">{item.username}</h2><p className="text-sm text-yellow-400">{item.guild_points} guild points</p></div></div><p className="mt-4 line-clamp-3 text-sm text-zinc-400">{item.bio || 'This member has not written a bio yet.'}</p><div className="mt-4 flex flex-wrap gap-2">{(item.interests || []).slice(0, 6).map((interest: string) => <span key={interest} className="rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-300">{interest}</span>)}</div><Link href={`/account/profile/${slug}`} className="mt-5 block rounded-lg bg-zinc-800 px-4 py-2 text-center font-semibold">View profile</Link></article>;
}

function SupplierResult({ item }: { item: any }) {
  return <article className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><div className="flex items-center gap-4"><div className="h-14 w-14 overflow-hidden rounded-xl bg-zinc-800">{item.logo ? <img src={item.logo} alt="" className="h-full w-full object-cover" /> : null}</div><div className="min-w-0"><h2 className="truncate font-bold">{item.company_name}</h2><p className="text-sm text-green-400">{item.is_verified ? '✓ MIGISTUS verified' : 'Supplier'}</p></div></div><p className="mt-4 line-clamp-3 text-sm text-zinc-400">{item.description || 'Verified MIGISTUS supplier.'}</p><div className="mt-4 flex flex-wrap gap-2">{(item.product_categories || []).slice(0, 6).map((category: string) => <span key={category} className="rounded-full bg-zinc-800 px-3 py-1 text-xs text-zinc-300">{category}</span>)}</div><Link href={`/supplier/${item.slug}`} className="mt-5 block rounded-lg bg-zinc-800 px-4 py-2 text-center font-semibold">View storefront</Link></article>;
}

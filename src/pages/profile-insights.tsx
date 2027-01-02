import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { useAuth } from '@/context/AuthContext';
import { useEffect, useState } from 'react';

export default function ProfileInsightsPage() {
  const { isAuthenticated, user } = useAuth();
  const type = user?.tier === 'Supplier' ? 'supplier' : 'user';
  const [data, setData] = useState<any>({ totals: {}, days: [] });
  useEffect(() => {
    if (isAuthenticated) fetch(`/api/profiles/analytics?type=${type}`, { credentials: 'include' }).then((response) => response.json()).then(setData);
  }, [isAuthenticated, type]);
  return <><Head><title>Profile Insights - MIGISTUS</title></Head><MainNavbar /><main className="min-h-screen bg-zinc-950 px-4 py-10 text-white"><div className="mx-auto max-w-5xl"><Link href={type === 'supplier' ? '/supplier-dashboard' : '/account'} className="text-sm text-yellow-400">← Back</Link><h1 className="mt-2 text-4xl font-black">Profile Insights</h1><p className="mt-2 text-zinc-400">Aggregated, privacy-safe activity from the last 30 days. Individual visitors are never shown.</p><div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{[['Profile views','views'],['Product clicks','product_clicks'],['New follows','follows'],['Contact clicks','contact_clicks'],['Event clicks','event_clicks'],['Shares','shares']].map(([label,key]) => <div key={key} className="rounded-xl border border-zinc-800 bg-zinc-900 p-6"><p className="text-3xl font-black text-yellow-400">{data.totals?.[key] || 0}</p><p className="mt-1 text-sm text-zinc-400">{label}</p></div>)}</div><section className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Daily activity</h2><div className="mt-5 space-y-2">{data.days?.map((row: any) => <div key={`${row.profile_type}-${row.day}`} className="grid grid-cols-2 gap-2 border-b border-zinc-800 py-2 text-sm sm:grid-cols-4"><span>{new Date(row.day).toLocaleDateString()}</span><span>{row.views} views</span><span>{row.product_clicks} product clicks</span><span>{row.shares} shares</span></div>)}{!data.days?.length && <p className="text-zinc-500">No profile traffic recorded yet.</p>}</div></section></div></main></>;
}

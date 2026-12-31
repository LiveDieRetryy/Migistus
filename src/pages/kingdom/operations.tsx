import { useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import DashboardLayout from '@/components/DashboardLayout';

const cards = [
  ['supplier_applications', 'Supplier applications', '/kingdom/suppliers', '🏭'],
  ['product_reviews', 'Product reviews', '/kingdom/supplier-products', '📦'],
  ['document_reviews', 'Document reviews', '/kingdom/suppliers', '📄'],
  ['refunds', 'Refunds', '/kingdom/refunds', '💰'],
  ['reports', 'Reports', '/moderation', '🛡️'],
  ['failed_emails', 'Failed emails', '/kingdom/marketing', '📧'],
  ['suspended_suppliers', 'Suspended suppliers', '/kingdom/suppliers', '⏸️'],
  ['payout_exceptions', 'Payout exceptions', '/kingdom/payouts', '💳'],
  ['support_tickets', 'Support tickets', '/kingdom/support', '🎧'],
] as const;

export default function OperationsPage() {
  const [data, setData] = useState<any>({ counts: {}, queue: [] });
  const [loading, setLoading] = useState(true);
  const load = async () => {
    setLoading(true);
    const response = await fetch('/api/admin/operations');
    if (response.ok) setData(await response.json());
    setLoading(false);
  };
  useEffect(() => { load(); }, []);

  return (
    <DashboardLayout>
      <Head><title>Operations Queue - MIGISTUS Kingdom</title></Head>
      <div className="min-h-screen bg-zinc-950 p-6 text-white">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[.2em] text-yellow-500">Kingdom Command Center</p>
              <h1 className="mt-2 text-3xl font-bold">Operations Queue</h1>
              <p className="mt-2 text-zinc-400">Every workflow needing staff attention, oldest first.</p>
            </div>
            <button onClick={load} className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 px-4 py-2 text-yellow-300 hover:bg-yellow-500/20">Refresh</button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {cards.map(([key, label, href, icon]) => (
              <Link key={key} href={href} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5 transition hover:border-yellow-500/40">
                <div className="flex items-center justify-between">
                  <span className="text-2xl">{icon}</span>
                  <span className={`text-3xl font-bold ${Number(data.counts[key] || 0) > 0 ? 'text-yellow-400' : 'text-zinc-600'}`}>
                    {Number(data.counts[key] || 0)}
                  </span>
                </div>
                <div className="mt-3 font-semibold">{label}</div>
              </Link>
            ))}
          </div>

          <div className="mt-8 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 p-5">
              <h2 className="text-xl font-bold">Priority queue</h2>
            </div>
            {loading ? (
              <div className="p-10 text-center text-zinc-500">Loading operations...</div>
            ) : data.queue.length === 0 ? (
              <div className="p-10 text-center text-green-400">All operational queues are clear.</div>
            ) : (
              <div className="divide-y divide-zinc-800">
                {data.queue.map((item: any) => (
                  <Link key={`${item.kind}-${item.reference_id}`} href={item.href} className="flex flex-wrap items-center justify-between gap-4 p-5 hover:bg-zinc-800/60">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-zinc-800 px-2 py-1 text-xs uppercase text-zinc-400">{item.kind.replace('-', ' ')}</span>
                        {item.overdue && <span className="rounded bg-red-500/15 px-2 py-1 text-xs font-bold text-red-300">Overdue 72h</span>}
                      </div>
                      <div className="mt-2 font-semibold text-white">{item.title}</div>
                      <div className="mt-1 text-sm capitalize text-zinc-400">{item.status}</div>
                    </div>
                    <div className="text-right text-sm text-zinc-400">
                      <div>{item.ageHours}h open</div>
                      <div>{new Date(item.created_at).toLocaleString()}</div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}

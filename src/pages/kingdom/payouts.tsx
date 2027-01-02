import { useEffect, useState } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';

export default function PayoutLedgerPage() {
  const [payouts, setPayouts] = useState<any[]>([]);
  const [filter, setFilter] = useState('');
  const load = async () => {
    const response = await fetch(`/api/payouts${filter ? `?status=${filter}` : ''}`);
    if (response.ok) setPayouts((await response.json()).payouts || []);
  };
  useEffect(() => { load(); }, [filter]);

  const totals = payouts.reduce((result, payout) => {
    result.total += Number(payout.net_amount || payout.amount || 0);
    if (payout.status === 'pending') result.pending += Number(payout.net_amount || payout.amount || 0);
    if (payout.status === 'held') result.held += Number(payout.net_amount || payout.amount || 0);
    return result;
  }, { total: 0, pending: 0, held: 0 });

  const update = async (payoutId: number, action: 'hold' | 'release-hold' | 'retry') => {
    const reason = window.prompt(
      action === 'hold'
        ? 'Why is this payout held?'
        : action === 'retry'
          ? 'Reason for retrying this payout'
          : 'Reason for releasing this payout hold'
    );
    if (!reason || reason.trim().length < 10) return;
    const response = await fetch('/api/payouts', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ payoutId, action, reason }),
    });
    if (response.ok) load();
    else if (response.status === 202) {
      alert('Approval requested. Ask the Master Admin to approve it in Systems & Staff, then retry.');
    }
  };

  return (
    <DashboardLayout>
      <Head><title>Supplier Payout Ledger - MIGISTUS Kingdom</title></Head>
      <main className="min-h-screen bg-zinc-950 p-6 text-white">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-3xl font-bold text-yellow-400">Supplier Payout Ledger</h1>
          <p className="mt-2 text-zinc-400">Automatic 7-day post-delivery releases, with exception-only holds.</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {[['Total ledger', totals.total], ['Pending', totals.pending], ['On hold', totals.held]].map(([label, value]) => (
              <div key={label} className="rounded-xl border border-zinc-800 bg-zinc-900 p-5">
                <div className="text-sm text-zinc-400">{label}</div>
                <div className="mt-2 text-2xl font-bold text-yellow-400">${Number(value).toFixed(2)}</div>
              </div>
            ))}
          </div>
          <select value={filter} onChange={(event) => setFilter(event.target.value)} className="mt-6 rounded-lg border border-zinc-700 bg-zinc-900 px-4 py-2">
            <option value="">All payouts</option>
            <option value="pending">Pending</option>
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="failed">Failed</option>
            <option value="held">Held</option>
          </select>
          <div className="mt-3 rounded-lg border border-blue-500/20 bg-blue-500/5 p-3 text-sm text-blue-200">
            Payout processing requires `PAYOUT_PROCESSOR_URL`, `PAYOUT_PROCESSOR_KEY`, and `CRON_SECRET`.
            Failed payouts can be safely queued for the next cron run with Retry.
          </div>
          <div className="mt-4 overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[1000px] text-left text-sm">
              <thead className="bg-zinc-900 text-zinc-400">
                <tr><th className="p-3">Supplier</th><th className="p-3">Order / item</th><th className="p-3">Gross</th><th className="p-3">Fee</th><th className="p-3">Net</th><th className="p-3">Eligibility</th><th className="p-3">Status</th><th className="p-3">Action</th></tr>
              </thead>
              <tbody>
                {payouts.map((payout) => (
                  <tr key={payout.id} className="border-t border-zinc-800 bg-zinc-950/70">
                    <td className="p-3"><div className="font-medium text-white">{payout.company_name || payout.supplier_id}</div><div className="text-xs text-zinc-500">{payout.supplier_email}</div></td>
                    <td className="p-3"><div>{payout.order_number || `Order ${payout.order_id}`}</div><div className="text-xs text-zinc-500">{payout.product_name} × {payout.quantity}</div></td>
                    <td className="p-3">${Number(payout.gross_amount || 0).toFixed(2)}</td>
                    <td className="p-3">${Number(payout.platform_fee || 0).toFixed(2)}</td>
                    <td className="p-3 font-bold text-green-400">${Number(payout.net_amount || payout.amount || 0).toFixed(2)}</td>
                    <td className="p-3">{payout.eligible_at ? new Date(payout.eligible_at).toLocaleDateString() : 'Awaiting delivery'}</td>
                    <td className="p-3"><span className="capitalize">{payout.status}</span>{payout.hold_reason && <div className="max-w-[200px] text-xs text-red-300">{payout.hold_reason}</div>}{payout.external_transfer_id && <div className="text-xs text-zinc-500">{payout.external_transfer_id}</div>}</td>
                    <td className="p-3">
                      {payout.status === 'failed' && <button onClick={() => update(payout.id, 'retry')} className="mr-2 rounded bg-blue-600 px-3 py-1 text-xs">Retry</button>}
                      {payout.status === 'held' ? <button onClick={() => update(payout.id, 'release-hold')} className="rounded bg-green-600 px-3 py-1 text-xs">Release Hold</button> : !['completed', 'processing', 'failed'].includes(payout.status) && <button onClick={() => update(payout.id, 'hold')} className="rounded bg-red-600 px-3 py-1 text-xs">Exception Hold</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </main>
    </DashboardLayout>
  );
}

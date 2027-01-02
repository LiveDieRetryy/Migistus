import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FormEvent, useEffect, useState } from 'react';
import MainNavbar from '@/components/nav/MainNavbar';
import { useAuth } from '@/context/AuthContext';

type OrderDetail = {
  id: number;
  order_number: string;
  status: string;
  payment_status?: string;
  escrow_status?: string;
  settlement_locked?: boolean;
  tracking_number?: string;
  total_amount: number | string;
  charged_amount?: number | string;
  final_amount?: number | string;
  price_adjustment?: number | string;
  created_at: string;
  shipping_address?: Record<string, string>;
  order_items?: Array<Record<string, string | number>>;
  fulfillment_events?: Array<Record<string, string | number>>;
  refunds?: Array<Record<string, string | number>>;
};

const money = (value: unknown) => Number(value || 0).toLocaleString('en-US', {
  style: 'currency',
  currency: 'USD',
});

const titleCase = (value: string) => value.replace(/-/g, ' ').replace(/\b\w/g, (letter: string) => letter.toUpperCase());

export default function OrderDetailsPage() {
  const router = useRouter();
  const { isAuthenticated, loading: authLoading } = useAuth();
  const [order, setOrder] = useState<OrderDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refundOpen, setRefundOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [refundReason, setRefundReason] = useState('item_issue');
  const [refundAmount, setRefundAmount] = useState('');
  const [refundDescription, setRefundDescription] = useState('');

  const loadOrder = async () => {
    if (!router.query.id) return;
    setLoading(true);
    setError('');
    const response = await fetch(`/api/orders/${router.query.id}`, { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) {
      setError(data.error || 'Unable to load this order.');
      setLoading(false);
      return;
    }
    setOrder(data.order);
    setRefundAmount(String(Number(data.order.final_amount || data.order.total_amount || 0).toFixed(2)));
    setLoading(false);
  };

  useEffect(() => {
    if (!authLoading && !isAuthenticated) router.replace('/login?redirect=/account/orders');
  }, [authLoading, isAuthenticated, router]);

  useEffect(() => {
    if (router.isReady && isAuthenticated) loadOrder();
  }, [router.isReady, router.query.id, isAuthenticated]);

  const submitRefund = async (event: FormEvent) => {
    event.preventDefault();
    if (!order) return;
    setSubmitting(true);
    setError('');
    const response = await fetch('/api/refunds', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        orderId: order.id,
        amount: Number(refundAmount),
        reason: refundReason,
        description: refundDescription,
      }),
    });
    const data = await response.json();
    setSubmitting(false);
    if (!response.ok) {
      setError(data.error || 'Unable to submit the refund request.');
      return;
    }
    setRefundOpen(false);
    await loadOrder();
  };

  const finalAmount = Number(order?.final_amount || order?.total_amount || 0);
  const chargedAmount = Number(order?.charged_amount || order?.total_amount || 0);
  const walletCredit = Number(order?.price_adjustment || Math.max(0, chargedAmount - finalAmount));
  const refundEligible = order
    && order.payment_status === 'paid'
    && order.status !== 'cancelled'
    && !(order.refunds || []).some((refund) => !['rejected', 'cancelled'].includes(String(refund.status)));

  return (
    <>
      <Head><title>{order ? `${order.order_number} - ` : ''}Order Details - MIGISTUS</title></Head>
      <MainNavbar />
      <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
        <div className="mx-auto max-w-5xl">
          <Link href="/account/orders" className="text-sm font-semibold text-yellow-400 hover:text-yellow-300">← All orders</Link>
          {loading ? (
            <div className="mt-20 text-center text-zinc-400">Loading order details...</div>
          ) : error && !order ? (
            <div className="mt-10 rounded-2xl border border-red-500/30 bg-red-500/10 p-6 text-red-200">{error}</div>
          ) : order ? (
            <>
              <header className="mt-6 flex flex-col gap-5 rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-mono text-yellow-400">{order.order_number}</p>
                  <h1 className="mt-1 text-3xl font-bold">Order details</h1>
                  <p className="mt-2 text-sm text-zinc-400">Placed {new Date(order.created_at).toLocaleString()}</p>
                </div>
                <div className="rounded-full border border-yellow-500/30 bg-yellow-500/10 px-4 py-2 text-sm font-bold capitalize text-yellow-200">{order.status}</div>
              </header>

              {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-200">{error}</div>}

              <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr_.8fr]">
                <div className="space-y-6">
                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h2 className="text-xl font-bold">Items</h2>
                    <div className="mt-4 divide-y divide-zinc-800">
                      {(order.order_items || []).map((item) => (
                        <div key={String(item.id)} className="flex items-center gap-4 py-4">
                          {item.productImage ? (
                            <img src={String(item.productImage)} alt="" className="h-16 w-16 rounded-xl object-cover" />
                          ) : (
                            <div className="h-16 w-16 rounded-xl bg-zinc-800" />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="font-semibold">{String(item.productName)}</p>
                            <p className="text-sm text-zinc-400">Qty {String(item.quantity)} · {money(item.unitPrice)} each</p>
                          </div>
                          <p className="font-bold">{money(item.totalPrice)}</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h2 className="text-xl font-bold">Fulfillment timeline</h2>
                    <div className="mt-5 space-y-4">
                      {(order.fulfillment_events?.length ? order.fulfillment_events : [{ status: order.status, created_at: order.created_at }]).map((event, index) => (
                        <div key={String(event.id || index)} className="flex gap-4">
                          <div className="mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-yellow-500 text-xs font-black text-black">{index + 1}</div>
                          <div className="border-b border-zinc-800 pb-4">
                            <p className="font-semibold capitalize">{titleCase(String(event.status))}</p>
                            <p className="mt-1 text-sm text-zinc-400">{new Date(String(event.createdAt || event.created_at)).toLocaleString()}</p>
                            {event.trackingNumber && <p className="mt-2 font-mono text-sm text-yellow-300">{String(event.trackingNumber)}</p>}
                            {event.note && <p className="mt-2 text-sm text-zinc-300">{String(event.note)}</p>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>
                </div>

                <aside className="space-y-6">
                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h2 className="text-xl font-bold">Payment summary</h2>
                    <dl className="mt-4 space-y-3 text-sm">
                      <div className="flex justify-between"><dt className="text-zinc-400">Charged</dt><dd>{money(chargedAmount)}</dd></div>
                      <div className="flex justify-between"><dt className="text-zinc-400">Final guild price</dt><dd className="font-semibold">{money(finalAmount)}</dd></div>
                      {walletCredit > 0 && <div className="flex justify-between"><dt className="text-green-400">Returned to wallet</dt><dd className="text-green-400">{money(walletCredit)}</dd></div>}
                      <div className="flex justify-between border-t border-zinc-800 pt-3"><dt className="text-zinc-400">Escrow</dt><dd className="capitalize">{titleCase(String(order.escrow_status || 'reserved'))}</dd></div>
                    </dl>
                    <a href={`/api/orders/${order.id}/receipt`} target="_blank" rel="noopener noreferrer" className="mt-5 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Open printable receipt</a>
                  </section>

                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h2 className="text-xl font-bold">Shipping</h2>
                    <p className="mt-3 text-sm text-zinc-300">
                      {[order.shipping_address?.firstName, order.shipping_address?.lastName].filter(Boolean).join(' ')}<br />
                      {order.shipping_address?.address1}<br />
                      {[order.shipping_address?.city, order.shipping_address?.state, order.shipping_address?.zipCode].filter(Boolean).join(', ')}
                    </p>
                    {order.tracking_number && (
                      <a href={`https://www.google.com/search?q=${encodeURIComponent(`${order.tracking_number} tracking`)}`} target="_blank" rel="noopener noreferrer" className="mt-4 block rounded-lg bg-zinc-800 px-4 py-3 text-center font-semibold">Track {order.tracking_number}</a>
                    )}
                  </section>

                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                    <h2 className="text-xl font-bold">Need help?</h2>
                    <p className="mt-2 text-sm text-zinc-400">Contact Support with this order attached, or request a staff-reviewed refund.</p>
                    <div className="mt-4 grid gap-2">
                      <Link href={`/contact?category=orders&orderId=${order.id}&subject=${encodeURIComponent(`Help with order ${order.order_number}`)}&description=${encodeURIComponent(`I need help with order ${order.order_number}.`)}`} className="rounded-lg bg-zinc-800 px-4 py-3 text-center font-semibold">Contact support</Link>
                      {refundEligible && <button onClick={() => setRefundOpen(true)} className="rounded-lg border border-yellow-500/40 px-4 py-3 font-semibold text-yellow-300">Request refund</button>}
                      {!refundEligible && <p className="text-center text-xs text-zinc-500">A refund is not currently available or is already pending.</p>}
                    </div>
                    {(order.refunds?.length || 0) > 0 && (
                      <div className="mt-4 border-t border-zinc-800 pt-4">
                        <p className="text-sm font-semibold">Refund requests</p>
                        {order.refunds?.map((refund) => <p key={String(refund.id)} className="mt-2 text-xs text-zinc-400">{money(refund.amount)} · {titleCase(String(refund.status))}</p>)}
                      </div>
                    )}
                  </section>
                </aside>
              </div>
            </>
          ) : null}
        </div>
      </main>

      {refundOpen && order && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-labelledby="refund-title">
          <form onSubmit={submitRefund} className="w-full max-w-lg rounded-2xl border border-yellow-500/30 bg-zinc-900 p-6 text-white shadow-2xl">
            <h2 id="refund-title" className="text-2xl font-bold">Request a refund</h2>
            <p className="mt-2 text-sm text-zinc-400">Requests are reviewed by staff. The final amount cannot exceed {money(finalAmount)}.</p>
            <label className="mt-5 block text-sm font-semibold">Reason
              <select value={refundReason} onChange={(event) => setRefundReason(event.target.value)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3">
                <option value="item_issue">Item damaged or incorrect</option>
                <option value="not_received">Item not received</option>
                <option value="changed_mind">Changed my mind</option>
                <option value="billing">Billing issue</option>
                <option value="other">Other</option>
              </select>
            </label>
            <label className="mt-4 block text-sm font-semibold">Amount
              <input type="number" min="0.01" max={finalAmount} step="0.01" value={refundAmount} onChange={(event) => setRefundAmount(event.target.value)} required className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
            </label>
            <label className="mt-4 block text-sm font-semibold">Details
              <textarea value={refundDescription} onChange={(event) => setRefundDescription(event.target.value)} rows={4} minLength={15} required placeholder="Describe what happened and the resolution you need." className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
            </label>
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setRefundOpen(false)} className="rounded-lg px-4 py-2 text-zinc-300">Cancel</button>
              <button disabled={submitting} className="rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black disabled:opacity-50">{submitting ? 'Submitting...' : 'Submit request'}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}

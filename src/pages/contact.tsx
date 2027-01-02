import { FormEvent, useEffect, useState } from 'react';
import Head from 'next/head';
import MainNavbar from '@/components/nav/MainNavbar';
import { useAuth } from '@/context/AuthContext';
import { useRouter } from 'next/router';
import Link from 'next/link';

const categories = [
  ['account', 'Account & sign-in'],
  ['orders', 'Order & cancellation'],
  ['payments', 'Payment or wallet'],
  ['shipping', 'Shipping & tracking'],
  ['returns', 'Return or refund'],
  ['supplier', 'Supplier portal'],
  ['product', 'Product question'],
  ['technical', 'Technical issue'],
  ['privacy', 'Privacy request'],
  ['other', 'Other'],
];

export default function ContactPage() {
  const { user, isAuthenticated, loading } = useAuth();
  const router = useRouter();
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [form, setForm] = useState({ category: 'account', subject: '', description: '', orderId: '' });
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = async () => {
    const response = await fetch('/api/support', { credentials: 'include' });
    if (response.ok) setTickets((await response.json()).tickets || []);
  };
  useEffect(() => { if (isAuthenticated) loadTickets(); }, [isAuthenticated]);
  useEffect(() => {
    if (!router.isReady) return;
    const category = typeof router.query.category === 'string' ? router.query.category : '';
    const subject = typeof router.query.subject === 'string' ? router.query.subject : '';
    const description = typeof router.query.description === 'string' ? router.query.description : '';
    const orderId = typeof router.query.orderId === 'string' ? router.query.orderId : '';
    if (!category && !subject && !description && !orderId) return;
    setForm((current) => ({
      category: categories.some(([value]) => value === category) ? category : current.category,
      subject: subject.slice(0, 255) || current.subject,
      description: description.slice(0, 10000) || current.description,
      orderId: /^\d+$/.test(orderId) ? orderId : current.orderId,
    }));
  }, [router.isReady, router.query]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setMessage('');
    const response = await fetch('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await response.json();
    setSubmitting(false);
    if (!response.ok) return setMessage(data.error || 'Unable to submit support request');
    setMessage(`Support request ${data.ticket.ticket_number} created.`);
    setForm({ category: 'account', subject: '', description: '', orderId: '' });
    loadTickets();
  };

  const openTicket = async (id: number) => {
    const response = await fetch(`/api/support/${id}`, { credentials: 'include' });
    if (response.ok) setSelected((await response.json()).ticket);
  };
  const sendReply = async () => {
    if (!selected || !reply.trim()) return;
    const response = await fetch(`/api/support/${selected.id}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ body: reply }),
    });
    if (response.ok) {
      setReply('');
      openTicket(selected.id);
      loadTickets();
    }
  };

  return (
    <>
      <Head><title>Support Center - MIGISTUS</title></Head>
      <MainNavbar />
      <main className="min-h-screen bg-zinc-950 px-4 py-12 text-white">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 text-center">
            <h1 className="text-4xl font-bold text-yellow-400">MIGISTUS Support Center</h1>
            <p className="mt-3 text-zinc-400">Secure account-specific help for orders, payments, shipping, suppliers, privacy, and technical issues.</p>
          </div>

          {loading ? (
            <div className="text-center text-zinc-400">Loading support center...</div>
          ) : !isAuthenticated ? (
            <div className="mx-auto max-w-lg rounded-2xl border border-yellow-500/20 bg-zinc-900 p-8 text-center">
              <h2 className="text-2xl font-bold">Sign in to contact support</h2>
              <p className="mt-3 text-zinc-400">Support is account-specific so only you and authorized MIGISTUS staff can view your request and order details.</p>
              <Link href="/login?redirect=/contact" className="mt-6 inline-block rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black">Sign In</Link>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-[420px_1fr]">
              <section className="rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6">
                <h2 className="text-xl font-bold">Create Support Request</h2>
                <p className="mt-1 text-sm text-zinc-400">Submitting as {user?.email}</p>
                {message && <div className="mt-4 rounded-lg bg-yellow-500/10 p-3 text-sm text-yellow-200">{message}</div>}
                <form onSubmit={submit} className="mt-5 space-y-4">
                  <select value={form.category} onChange={(event) => setForm({ ...form, category: event.target.value })} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3">
                    {categories.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                  <input value={form.orderId} onChange={(event) => setForm({ ...form, orderId: event.target.value })} placeholder="Order ID (optional)" inputMode="numeric" className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
                  <input value={form.subject} onChange={(event) => setForm({ ...form, subject: event.target.value })} placeholder="Subject" minLength={5} required className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
                  <textarea value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="Explain what happened and what outcome you need..." minLength={15} required rows={7} className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
                  <button disabled={submitting} className="w-full rounded-lg bg-yellow-500 py-3 font-bold text-black disabled:opacity-50">{submitting ? 'Submitting...' : 'Submit Support Request'}</button>
                </form>
              </section>

              <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
                <h2 className="text-xl font-bold">Your Support Tickets</h2>
                <div className="mt-4 grid gap-4 lg:grid-cols-[300px_1fr]">
                  <div className="max-h-[600px] space-y-2 overflow-y-auto">
                    {tickets.length === 0 ? <p className="text-zinc-500">No support tickets yet.</p> : tickets.map((ticket) => (
                      <button key={ticket.id} onClick={() => openTicket(ticket.id)} className={`w-full rounded-lg border p-4 text-left ${selected?.id === ticket.id ? 'border-yellow-500/50 bg-yellow-500/5' : 'border-zinc-700 bg-zinc-800/40'}`}>
                        <div className="text-xs font-mono text-yellow-400">{ticket.ticket_number}</div>
                        <div className="mt-1 font-semibold">{ticket.subject}</div>
                        <div className="mt-1 text-xs capitalize text-zinc-500">{ticket.status} · {new Date(ticket.created_at).toLocaleDateString()}</div>
                      </button>
                    ))}
                  </div>
                  <div className="rounded-lg border border-zinc-800 bg-zinc-950/40 p-5">
                    {!selected ? <p className="text-zinc-500">Select a ticket to view the conversation.</p> : (
                      <>
                        <div className="border-b border-zinc-800 pb-4">
                          <div className="text-xs font-mono text-yellow-400">{selected.ticket_number}</div>
                          <h3 className="mt-1 text-xl font-bold">{selected.subject}</h3>
                          <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">{selected.description}</p>
                        </div>
                        <div className="my-4 space-y-3">
                          {(selected.messages || []).map((item: any) => (
                            <div key={item.id} className={`max-w-[90%] rounded-lg p-3 ${item.author_type === 'staff' ? 'ml-auto bg-yellow-500/10' : 'bg-zinc-800'}`}>
                              <div className="text-xs text-zinc-500">{item.author_type === 'staff' ? 'MIGISTUS' : 'You'} · {new Date(item.created_at).toLocaleString()}</div>
                              <p className="mt-2 whitespace-pre-wrap text-sm">{item.body}</p>
                            </div>
                          ))}
                        </div>
                        {!['closed', 'resolved'].includes(selected.status) && (
                          <>
                            <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={4} placeholder="Add information or reply..." className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
                            <button onClick={sendReply} className="mt-3 rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black">Send Reply</button>
                          </>
                        )}
                      </>
                    )}
                  </div>
                </div>
              </section>
            </div>
          )}
        </div>
      </main>
    </>
  );
}

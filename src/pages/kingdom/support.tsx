import { useEffect, useState } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';

export default function KingdomSupport() {
  const [tickets, setTickets] = useState<any[]>([]);
  const [selected, setSelected] = useState<any>(null);
  const [reply, setReply] = useState('');
  const [internal, setInternal] = useState(false);
  const [staff, setStaff] = useState<any[]>([]);

  const load = async () => {
    const response = await fetch('/api/admin/support');
    if (response.ok) setTickets((await response.json()).tickets || []);
    const assignees = await fetch('/api/admin/staff-assignees');
    if (assignees.ok) setStaff((await assignees.json()).staff || []);
  };
  const openTicket = async (id: number) => {
    const response = await fetch(`/api/admin/support?id=${id}`);
    if (response.ok) setSelected((await response.json()).ticket);
  };
  useEffect(() => { load(); }, []);

  const replyTicket = async () => {
    if (!selected || !reply.trim()) return;
    await fetch('/api/admin/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ticketId: selected.id,
        body: reply,
        internal,
        status: internal ? selected.status : 'waiting-on-customer',
      }),
    });
    setReply('');
    await openTicket(selected.id);
    load();
  };
  const update = async (changes: any) => {
    const response = await fetch('/api/admin/support', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ticketId: selected.id, ...changes }),
    });
    if (response.ok) {
      await openTicket(selected.id);
      load();
    }
  };

  return (
    <DashboardLayout>
      <Head><title>Support Queue - MIGISTUS Kingdom</title></Head>
      <main className="min-h-screen bg-zinc-950 p-6 text-white">
        <div className="mx-auto grid max-w-7xl gap-6 lg:grid-cols-[380px_1fr]">
          <section className="overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900">
            <div className="border-b border-zinc-800 p-5">
              <h1 className="text-2xl font-bold text-yellow-400">Support Queue</h1>
              <p className="mt-1 text-sm text-zinc-400">Prioritized by urgency and age.</p>
            </div>
            <div className="max-h-[75vh] overflow-y-auto divide-y divide-zinc-800">
              {tickets.map((ticket) => (
                <button key={ticket.id} onClick={() => openTicket(ticket.id)} className={`w-full p-4 text-left hover:bg-zinc-800/60 ${selected?.id === ticket.id ? 'bg-zinc-800' : ''}`}>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono text-yellow-400">{ticket.ticket_number}</span>
                    <span className={`rounded px-2 py-1 text-xs capitalize ${ticket.priority === 'high' ? 'bg-red-500/15 text-red-300' : 'bg-zinc-700 text-zinc-300'}`}>{ticket.priority}</span>
                  </div>
                  <div className="mt-2 font-semibold">{ticket.subject}</div>
                  <div className="mt-1 text-xs text-zinc-500">{ticket.requester_email} · {ticket.status}</div>
                  <div className="mt-1 flex items-center gap-2 text-xs">
                    <span className="text-zinc-500">{ticket.assigned_name ? `Assigned to ${ticket.assigned_name}` : 'Unassigned'}</span>
                    {ticket.sla_breached && <span className="text-red-300">SLA breached</span>}
                  </div>
                </button>
              ))}
            </div>
          </section>

          <section className="rounded-xl border border-zinc-800 bg-zinc-900 p-6">
            {!selected ? (
              <div className="flex h-full min-h-[500px] items-center justify-center text-zinc-500">Select a support ticket.</div>
            ) : (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-zinc-800 pb-5">
                  <div>
                    <div className="text-xs font-mono text-yellow-400">{selected.ticket_number}</div>
                    <h2 className="mt-1 text-2xl font-bold">{selected.subject}</h2>
                    <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-300">{selected.description}</p>
                    <p className="mt-2 text-xs text-zinc-500">{selected.requester_name} · {selected.requester_email} · {selected.account_type}</p>
                  </div>
                  <div className="flex gap-2">
                    <select value={selected.priority} onChange={(event) => update({ priority: event.target.value })} className="rounded bg-zinc-800 px-3 py-2">
                      <option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option>
                    </select>
                    <select value={selected.status} onChange={(event) => update({ status: event.target.value })} className="rounded bg-zinc-800 px-3 py-2">
                      <option value="open">Open</option><option value="waiting-on-staff">Waiting on staff</option><option value="waiting-on-customer">Waiting on customer</option><option value="resolved">Resolved</option><option value="closed">Closed</option>
                    </select>
                    <select
                      value={selected.assigned_to || ''}
                      onChange={(event) => {
                        const note = window.prompt('Handoff note for the next owner');
                        update({
                          assignedTo: event.target.value ? Number(event.target.value) : null,
                          handoffNote: note || '',
                        });
                      }}
                      className="rounded bg-zinc-800 px-3 py-2"
                    >
                      <option value="">Unassigned</option>
                      {staff.map((member) => (
                        <option key={member.id} value={member.id}>{member.username} · {member.role}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="my-5 space-y-3">
                  {(selected.messages || []).map((message: any) => (
                    <div key={message.id} className={`max-w-[85%] rounded-xl p-4 ${message.author_type === 'staff' ? 'ml-auto bg-yellow-500/10' : 'bg-zinc-800'}`}>
                      <div className="text-xs text-zinc-500">{message.username || message.author_type} · {new Date(message.created_at).toLocaleString()}</div>
                      <p className="mt-2 whitespace-pre-wrap text-sm">{message.body}</p>
                    </div>
                  ))}
                </div>
                <textarea value={reply} onChange={(event) => setReply(event.target.value)} rows={5} placeholder="Reply to the customer..." className="w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 outline-none focus:border-yellow-500" />
                <div className="mt-3 flex items-center justify-between">
                  <label className="flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" checked={internal} onChange={(event) => setInternal(event.target.checked)} /> Internal note</label>
                  <button onClick={replyTicket} className="rounded-lg bg-yellow-500 px-5 py-2 font-bold text-black">Send Reply</button>
                </div>
              </>
            )}
          </section>
        </div>
      </main>
    </DashboardLayout>
  );
}

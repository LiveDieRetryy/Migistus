import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { FormEvent, useEffect, useState } from 'react';
import { useRouter } from 'next/router';
import { useAuth } from '@/context/AuthContext';

export default function GuildEventsPage() {
  const router = useRouter();
  const { user } = useAuth();
  const [events, setEvents] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', eventType: 'gathering', startsAt: '', endsAt: '', capacity: '', locationUrl: '' });
  const load = async () => {
    const response = await fetch('/api/guild/events', { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to load events');
    else setEvents(data.events || []);
  };
  useEffect(() => { load(); }, []);
  const create = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const response = await fetch('/api/guild/events/create', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setError(data.error || 'Unable to create event');
    setShowForm(false);
    load();
  };
  const rsvp = async (eventId: number, status: string) => {
    const response = await fetch(`/api/guild/events/${eventId}/rsvp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ status }) });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to RSVP');
    else { setError(''); load(); }
  };
  const markAttended = async (eventId: number, userId: number) => {
    const response = await fetch(`/api/guild/events/${eventId}/attend`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId }),
    });
    const data = await response.json();
    if (!response.ok) setError(data.error || 'Unable to mark attendance');
    else load();
  };
  const selected = typeof router.query.event === 'string' ? Number(router.query.event) : null;
  return <>
    <Head><title>Guild Events - MIGISTUS</title></Head><MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white"><div className="mx-auto max-w-6xl">
      <div className="flex items-end justify-between gap-4"><div><Link href="/community" className="text-sm text-yellow-400">← Guild Hall</Link><h1 className="mt-2 text-4xl font-black">Guild Events</h1><p className="mt-2 text-zinc-400">Gather for live drops, supplier Q&As, voting nights, reveals, and community challenges.</p></div><button onClick={() => setShowForm(!showForm)} className="rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black">Host an Event</button></div>
      {error && <div role="alert" className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}
      {showForm && <form onSubmit={create} className="mt-6 grid gap-4 rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6 md:grid-cols-2"><h2 className="md:col-span-2 text-xl font-bold">Create a gathering</h2><input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required minLength={4} placeholder="Event title" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option>gathering</option><option>live drop</option><option>supplier Q&A</option><option>voting night</option><option>product reveal</option><option>community challenge</option></select><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} required minLength={10} rows={5} placeholder="What will happen, and how can members participate?" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3 md:col-span-2" /><label className="text-sm text-zinc-400">Starts<input type="datetime-local" required value={form.startsAt} onChange={(e) => setForm({ ...form, startsAt: e.target.value })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white" /></label><label className="text-sm text-zinc-400">Ends (optional)<input type="datetime-local" value={form.endsAt} onChange={(e) => setForm({ ...form, endsAt: e.target.value })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white" /></label><input type="number" min={2} max={10000} value={form.capacity} onChange={(e) => setForm({ ...form, capacity: e.target.value })} placeholder="Capacity (optional)" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><input value={form.locationUrl} onChange={(e) => setForm({ ...form, locationUrl: e.target.value })} placeholder="Location or meeting URL (optional)" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><div className="md:col-span-2 flex justify-end"><button disabled={busy} className="rounded-lg bg-yellow-500 px-6 py-3 font-bold text-black disabled:opacity-50">{busy ? 'Publishing...' : 'Publish Event'}</button></div></form>}
      <div className="mt-8 grid gap-5 md:grid-cols-2">{events.map((event) => <article id={`event-${event.id}`} key={event.id} className={`rounded-2xl border p-6 ${selected === event.id ? 'border-yellow-500 bg-yellow-500/5' : 'border-zinc-800 bg-zinc-900'}`}><p className="text-xs font-bold uppercase tracking-[.2em] text-purple-300">{event.event_type}</p><h2 className="mt-2 text-2xl font-bold">{event.title}</h2><p className="mt-3 whitespace-pre-wrap text-sm text-zinc-400">{event.description}</p><div className="mt-5 rounded-lg bg-zinc-950/50 p-4 text-sm"><p>{new Date(event.starts_at).toLocaleString()}</p><p className="mt-1 text-zinc-500">{event.attendee_count} attending{event.capacity ? ` · ${event.capacity} capacity` : ''}</p></div><div className="mt-5 flex flex-wrap gap-2"><button onClick={() => rsvp(event.id, event.my_status === 'going' ? 'cancelled' : 'going')} disabled={event.status !== 'published'} className={`rounded-lg px-4 py-2 font-bold ${event.my_status === 'going' ? 'bg-green-500/20 text-green-300' : 'bg-yellow-500 text-black'}`}>{event.my_status === 'going' ? 'Going ✓' : 'RSVP Going'}</button><button onClick={() => rsvp(event.id, event.my_status === 'interested' ? 'cancelled' : 'interested')} disabled={event.status !== 'published'} className="rounded-lg bg-zinc-800 px-4 py-2 font-semibold">{event.my_status === 'interested' ? 'Interested ✓' : 'Interested'}</button>{event.location_url && <a href={event.location_url} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-zinc-800 px-4 py-2 font-semibold">Open location</a>}</div>{event.created_by === user?.id && event.attendees?.length > 0 && <div className="mt-5 border-t border-zinc-800 pt-4"><p className="text-sm font-semibold">Organizer check-in</p><div className="mt-3 space-y-2">{event.attendees.map((attendee: any) => <div key={attendee.userId} className="flex items-center justify-between rounded bg-zinc-950/40 p-2 text-sm"><span>{attendee.username}</span>{attendee.status === 'attended' ? <span className="text-green-400">Attended</span> : <button onClick={() => markAttended(event.id, attendee.userId)} className="text-yellow-400">Mark attended</button>}</div>)}</div></div>}</article>)}</div>
    </div></main>
  </>;
}

import { useEffect, useState } from 'react';

export default function ProfileGallery({
  ownerType,
  ownerId,
  editable = false,
}: {
  ownerType: 'user' | 'supplier';
  ownerId: number;
  editable?: boolean;
}) {
  const [items, setItems] = useState<any[]>([]);
  const [form, setForm] = useState({ itemType: 'image', url: '', caption: '', altText: '', visibility: 'public' });
  const [lightbox, setLightbox] = useState<any | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const load = async () => {
    const response = await fetch(`/api/profiles/trust?action=gallery&ownerType=${ownerType}&ownerId=${ownerId}`, { credentials: 'include' });
    const data = await response.json();
    if (response.ok) setItems(data.items || []);
  };
  useEffect(() => { if (ownerId) load(); }, [ownerType, ownerId]);
  const add = async () => {
    setBusy(true);
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'gallery-add', ownerType, ownerId, ...form }),
    });
    const data = await response.json();
    setBusy(false);
    if (!response.ok) return setError(data.error || 'Unable to add item');
    setForm({ itemType: 'image', url: '', caption: '', altText: '', visibility: 'public' });
    setError(''); load();
  };
  const remove = async (itemId: number) => {
    const response = await fetch('/api/profiles/trust', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ operation: 'gallery-delete', itemId }) });
    if (response.ok) load();
  };
  useEffect(() => {
    if (!lightbox) return;
    const close = (event: KeyboardEvent) => { if (event.key === 'Escape') setLightbox(null); };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [lightbox]);
  return <section className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-6">
    <div className="flex items-end justify-between gap-4"><div><h2 className="text-xl font-bold">Profile gallery</h2><p className="mt-1 text-sm text-zinc-400">Images, collections, and allowlisted YouTube or Vimeo links.</p></div></div>
    {editable && <div className="mt-5 grid gap-3 rounded-xl border border-zinc-700 bg-zinc-950/50 p-4 md:grid-cols-[130px_1fr_1fr_130px_auto]">
      <select aria-label="Media type" value={form.itemType} onChange={(event) => setForm({ ...form, itemType: event.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option value="image">Image</option><option value="video">Video</option><option value="link">Link</option></select>
      <input value={form.url} onChange={(event) => setForm({ ...form, url: event.target.value })} placeholder="HTTPS media URL" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
      <input value={form.caption} onChange={(event) => setForm({ ...form, caption: event.target.value })} placeholder="Caption" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" />
      {form.itemType === 'image' && <input value={form.altText} onChange={(event) => setForm({ ...form, altText: event.target.value })} maxLength={500} placeholder="Alt text (required)" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" />}
      <select value={form.visibility} onChange={(event) => setForm({ ...form, visibility: event.target.value })} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option value="public">Public</option><option value="members">Members</option><option value="private">Private</option></select>
      <button disabled={busy || !form.url || (form.itemType === 'image' && !form.altText.trim())} onClick={add} className="rounded-lg bg-yellow-500 px-4 font-bold text-black disabled:opacity-50">{busy ? 'Adding...' : 'Add'}</button>
    </div>}
    {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
    <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.map((item) => <figure key={item.id} className="relative overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">
        {item.item_type === 'image' ? <button onClick={() => setLightbox(item)} className="block w-full text-left" aria-label={`Open ${item.alt_text || item.caption || 'gallery image'}`}><img src={item.url} alt={item.alt_text || item.caption || 'Profile gallery image'} className="h-52 w-full object-cover" /></button> : <a href={item.url} target="_blank" rel="noopener noreferrer" className="flex h-52 items-center justify-center bg-gradient-to-br from-purple-900/40 to-zinc-900 text-center"><span className="px-4 font-bold">{item.item_type === 'video' ? '▶ Watch video' : '↗ Open linked content'}</span></a>}
        <figcaption className="flex items-start justify-between gap-3 p-3 text-sm text-zinc-300"><span>{item.caption || 'Shared media'}{editable && <span className="ml-2 text-xs capitalize text-zinc-500">· {item.visibility}</span>}</span>{editable && <button onClick={() => remove(item.id)} aria-label={`Remove ${item.caption || 'gallery item'}`} className="text-red-300">Remove</button>}</figcaption>
      </figure>)}
      {!items.length && <p className="col-span-full rounded-xl border border-dashed border-zinc-700 p-8 text-center text-zinc-500">No public gallery items yet.</p>}
    </div>
    {lightbox && <div role="dialog" aria-modal="true" aria-label="Gallery image preview" className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4" onClick={() => setLightbox(null)}><button autoFocus onClick={() => setLightbox(null)} className="absolute right-5 top-5 rounded-full bg-zinc-800 px-4 py-2 font-bold" aria-label="Close gallery preview">Close</button><figure className="max-h-[90vh] max-w-5xl" onClick={(event) => event.stopPropagation()}><img src={lightbox.url} alt={lightbox.alt_text || lightbox.caption || 'Profile gallery image'} className="max-h-[80vh] max-w-full rounded-xl object-contain" />{lightbox.caption && <figcaption className="mt-3 text-center text-zinc-300">{lightbox.caption}</figcaption>}</figure></div>}
  </section>;
}

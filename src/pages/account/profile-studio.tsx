import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import ProfileGallery from '@/components/profile/ProfileGallery';

function FeaturedSelect({ label, value, options, labelFor, onChange }: {
  label: string;
  value: number | null | undefined;
  options: any[];
  labelFor: (item: any) => string;
  onChange: (value: number | null) => void;
}) {
  return <label className="text-sm text-zinc-400">{label}<select value={value || ''} onChange={(event) => onChange(event.target.value ? Number(event.target.value) : null)} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white"><option value="">None</option>{options.map((item) => <option key={item.id} value={item.id}>{labelFor(item)}</option>)}</select></label>;
}

const visibility = ['public', 'members', 'private'];
const profileSections = ['overview', 'activity', 'reviews', 'collections', 'achievements', 'parties', 'events', 'gallery', 'about'];

export default function ProfileStudioPage() {
  const { user, isAuthenticated } = useAuth();
  const [profile, setProfile] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>({ totals: {} });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [interestInput, setInterestInput] = useState('');
  const [collections, setCollections] = useState<any[]>([]);
  const [collectionTitle, setCollectionTitle] = useState('');
  const [collectionDescription, setCollectionDescription] = useState('');
  const [collectionVisibility, setCollectionVisibility] = useState('public');
  const [featuredOptions, setFeaturedOptions] = useState<any>({ posts: [], products: [], parties: [], reviews: [] });
  const [galleryItems, setGalleryItems] = useState<any[]>([]);
  const [draggedSection, setDraggedSection] = useState<string | null>(null);
  useEffect(() => {
    if (!isAuthenticated) return;
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include' }),
      fetch('/api/profiles/analytics?type=user', { credentials: 'include' }),
      fetch(`/api/profiles/trust?action=collections&ownerId=${user?.id}`, { credentials: 'include' }),
      fetch('/api/profiles/trust?action=featured-options', { credentials: 'include' }),
      fetch(`/api/profiles/trust?action=gallery&ownerType=user&ownerId=${user?.id}`, { credentials: 'include' }),
    ]).then(async ([profileResponse, analyticsResponse, collectionsResponse, featuredResponse, galleryResponse]) => {
      const profileData = await profileResponse.json();
      setProfile({ ...profileData.profile, completeness: profileData.completeness });
      if (analyticsResponse.ok) setAnalytics(await analyticsResponse.json());
      if (collectionsResponse.ok) setCollections((await collectionsResponse.json()).collections || []);
      if (featuredResponse.ok) setFeaturedOptions(await featuredResponse.json());
      if (galleryResponse.ok) setGalleryItems((await galleryResponse.json()).items || []);
    });
  }, [isAuthenticated]);
  if (!isAuthenticated) return <><MainNavbar /><main className="min-h-screen bg-zinc-950 p-10 text-center text-white"><p>Sign in to open Profile Studio.</p><Link href="/login?redirect=/account/profile-studio" className="mt-4 inline-block text-yellow-400">Sign In</Link></main></>;
  if (!profile) return <><MainNavbar /><main className="min-h-screen bg-zinc-950 p-10 text-center text-zinc-400">Loading Profile Studio...</main></>;
  const addInterest = () => {
    const value = interestInput.trim();
    if (value && !(profile.interests || []).includes(value)) {
      setProfile({ ...profile, interests: [...(profile.interests || []), value].slice(0, 20) });
    }
    setInterestInput('');
  };
  const save = async () => {
    setSaving(true); setMessage('');
    const response = await fetch('/api/users/profile', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        interests: profile.interests,
        privacy: profile.privacy,
        featured: {
          postId: profile.featured_post_id,
          productId: profile.featured_product_id,
          partyId: profile.featured_party_id,
          reviewId: profile.featured_review_id,
        },
        sectionOrder: profile.sectionOrder || profile.section_order || profileSections,
        hiddenSections: profile.hiddenSections || profile.hidden_sections || [],
      }),
    });
    const data = await response.json();
    setSaving(false);
    setMessage(response.ok ? `Profile saved. ${data.completeness}% complete.` : data.error || 'Unable to save profile');
  };
  const createCollection = async () => {
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation: 'collection-create', title: collectionTitle, description: collectionDescription, visibility: collectionVisibility }),
    });
    const data = await response.json();
    if (!response.ok) setMessage(data.error || 'Unable to create collection');
    else {
      setCollections((current) => [data.collection, ...current]);
      setCollectionTitle('');
      setCollectionDescription('');
    }
  };
  const collectionAction = async (operation: string, payload: object) => {
    const response = await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ operation, ...payload }),
    });
    const data = await response.json();
    if (!response.ok) return setMessage(data.error || 'Unable to update collection');
    const refreshed = await fetch(`/api/profiles/trust?action=collections&ownerId=${user?.id}`, { credentials: 'include' });
    if (refreshed.ok) setCollections((await refreshed.json()).collections || []);
  };
  const moveSection = (target: string) => {
    if (!draggedSection || draggedSection === target) return;
    const order = [...(profile.sectionOrder || profile.section_order || profileSections)];
    const from = order.indexOf(draggedSection);
    const to = order.indexOf(target);
    order.splice(from, 1);
    order.splice(to, 0, draggedSection);
    setProfile({ ...profile, sectionOrder: order, section_order: order });
    setDraggedSection(null);
  };
  const slug = String(user?.username || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return <>
    <Head><title>Profile Studio - MIGISTUS</title></Head><MainNavbar />
    <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
      <div className="mx-auto max-w-5xl">
        <div className="flex flex-wrap items-end justify-between gap-4"><div><Link href={`/account/profile/${slug}`} className="text-sm text-yellow-400">← Back to profile</Link><h1 className="mt-2 text-4xl font-black">Profile Studio</h1><p className="mt-2 text-zinc-400">Control identity, discovery, featured content, privacy, and private analytics.</p></div><button onClick={save} disabled={saving} className="rounded-lg bg-yellow-500 px-6 py-3 font-bold text-black disabled:opacity-50">{saving ? 'Saving...' : 'Save Profile'}</button></div>
        {message && <div role="status" className="mt-5 rounded-lg border border-yellow-500/20 bg-yellow-500/5 p-4 text-yellow-200">{message}</div>}
        <div className="mt-8 grid gap-8 lg:grid-cols-[1.2fr_.8fr]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Interests and discovery</h2>
              <p className="mt-2 text-sm text-zinc-400">Members and parties can be recommended based on these interests. Do not include sensitive personal information.</p>
              <div className="mt-4 flex gap-2"><input value={interestInput} onChange={(e) => setInterestInput(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addInterest(); } }} placeholder="e.g. board games, collectibles, coffee gear" className="min-w-0 flex-1 rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><button onClick={addInterest} type="button" className="rounded-lg bg-zinc-800 px-4 font-bold">Add</button></div>
              <div className="mt-4 flex flex-wrap gap-2">{(profile.interests || []).map((interest: string) => <button key={interest} onClick={() => setProfile({ ...profile, interests: profile.interests.filter((item: string) => item !== interest) })} className="rounded-full border border-yellow-500/30 bg-yellow-500/10 px-3 py-1 text-sm text-yellow-200">{interest} ×</button>)}</div>
            </section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Profile sections and visitor preview</h2>
              <p className="mt-2 text-sm text-zinc-400">Choose section order and temporarily hide sections. Hidden sections remain manageable by you but are omitted for visitors.</p>
              <div className="mt-5 space-y-2">{(profile.sectionOrder || profile.section_order || profileSections).map((section: string, index: number) => {
                const hidden = (profile.hiddenSections || profile.hidden_sections || []).includes(section);
                return <div key={section} draggable onDragStart={() => setDraggedSection(section)} onDragOver={(event) => event.preventDefault()} onDrop={() => moveSection(section)} className="flex cursor-move items-center gap-3 rounded-lg bg-zinc-950/40 p-3"><span aria-hidden className="text-zinc-600">⠿</span><button aria-label={`Move ${section} up`} disabled={index === 0} onClick={() => { const next = [...(profile.sectionOrder || profile.section_order || profileSections)]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setProfile({ ...profile, sectionOrder: next, section_order: next }); }} className="rounded bg-zinc-800 px-2 py-1 disabled:opacity-30">↑</button><button aria-label={`Move ${section} down`} disabled={index === profileSections.length - 1} onClick={() => { const current = [...(profile.sectionOrder || profile.section_order || profileSections)]; [current[index], current[index + 1]] = [current[index + 1], current[index]]; setProfile({ ...profile, sectionOrder: current, section_order: current }); }} className="rounded bg-zinc-800 px-2 py-1 disabled:opacity-30">↓</button><span className="flex-1 capitalize">{section}</span><label className="flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" checked={hidden} onChange={(event) => { const current = profile.hiddenSections || profile.hidden_sections || []; const next = event.target.checked ? [...current, section] : current.filter((item: string) => item !== section); setProfile({ ...profile, hiddenSections: next, hidden_sections: next }); }} /> Hide from visitors</label></div>;
              })}</div>
              <Link href={`/account/profile/${slug}?preview=visitor`} className="mt-5 block rounded-lg bg-zinc-800 px-4 py-3 text-center font-semibold">Open profile as visitor</Link>
            </section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Privacy controls</h2>
              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {['profile','activity','parties','events','achievements'].map((key) => <label key={key} className="text-sm text-zinc-400"><span className="capitalize">{key}</span><select value={profile.privacy?.[key] || 'public'} onChange={(e) => setProfile({ ...profile, privacy: { ...profile.privacy, [key]: e.target.value } })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white">{visibility.map((value) => <option key={value} value={value}>{value === 'members' ? 'Signed-in members' : value}</option>)}</select></label>)}
                <label className="text-sm text-zinc-400">Location<select value={profile.privacy?.location || 'country'} onChange={(e) => setProfile({ ...profile, privacy: { ...profile.privacy, location: e.target.value } })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white"><option value="full">City and country</option><option value="country">Country only</option><option value="hidden">Hidden</option></select></label>
                <label className="text-sm text-zinc-400">Messages<select value={profile.privacy?.messages || 'members'} onChange={(e) => setProfile({ ...profile, privacy: { ...profile.privacy, messages: e.target.value } })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white"><option value="members">Members</option><option value="following">People I follow</option><option value="anyone">Anyone</option><option value="none">Nobody</option></select></label>
                <label className="flex items-center gap-3 sm:col-span-2"><input type="checkbox" checked={profile.privacy?.search !== false} onChange={(e) => setProfile({ ...profile, privacy: { ...profile.privacy, search: e.target.checked } })} /> Include my profile in member discovery</label>
                <label className="flex items-center gap-3 sm:col-span-2"><input type="checkbox" checked={profile.privacy?.onlineStatus !== false} onChange={(e) => setProfile({ ...profile, privacy: { ...profile.privacy, onlineStatus: e.target.checked } })} /> Show my online status</label>
              </div>
            </section>
            <ProfileGallery ownerType="user" ownerId={Number(user?.id || 0)} editable />
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Collections</h2>
              <p className="mt-2 text-sm text-zinc-400">Organize products and gallery items into public showcases.</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_140px_auto]"><input value={collectionTitle} onChange={(event) => setCollectionTitle(event.target.value)} placeholder="Collection title" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><input value={collectionDescription} onChange={(event) => setCollectionDescription(event.target.value)} placeholder="Short description" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><select value={collectionVisibility} onChange={(event) => setCollectionVisibility(event.target.value)} className="rounded-lg border border-zinc-700 bg-zinc-800 p-3"><option value="public">Public</option><option value="members">Members</option><option value="private">Private</option></select><button onClick={createCollection} disabled={collectionTitle.trim().length < 3} className="rounded-lg bg-yellow-500 px-5 font-bold text-black disabled:opacity-50">Create</button></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{collections.map((collection) => <article key={collection.id} className="rounded-lg border border-zinc-700 bg-zinc-950/40 p-4"><input value={collection.title} onChange={(event) => setCollections((current) => current.map((item) => item.id === collection.id ? { ...item, title: event.target.value } : item))} className="w-full rounded bg-zinc-900 p-2 font-semibold" /><textarea value={collection.description || ''} onChange={(event) => setCollections((current) => current.map((item) => item.id === collection.id ? { ...item, description: event.target.value } : item))} rows={2} className="mt-2 w-full rounded bg-zinc-900 p-2 text-sm text-zinc-300" /><div className="mt-3 flex items-center gap-2"><select value={collection.visibility} onChange={(event) => setCollections((current) => current.map((item) => item.id === collection.id ? { ...item, visibility: event.target.value } : item))} className="rounded bg-zinc-800 px-2 py-1 text-xs"><option value="public">Public</option><option value="members">Members</option><option value="private">Private</option></select><span className="flex-1 text-xs text-zinc-500">{collection.items?.length || 0} items</span><button onClick={() => collectionAction('collection-update', { collectionId: collection.id, ...collection })} className="text-xs text-yellow-400">Save</button><button onClick={() => collectionAction('collection-delete', { collectionId: collection.id })} className="text-xs text-red-400">Delete</button></div><div className="mt-4 space-y-2">{(collection.items || []).map((item: any, index: number) => <div key={item.itemId} className="flex items-center gap-2 rounded bg-zinc-900 p-2 text-xs"><button disabled={index === 0} onClick={() => collectionAction('collection-reorder', { collectionId: collection.id, itemIds: [...collection.items].sort((a: any, b: any) => a.sortOrder - b.sortOrder).map((entry: any) => entry.itemId).filter(Boolean).map((id: number, currentIndex: number, ids: number[]) => currentIndex === index ? ids[index - 1] : currentIndex === index - 1 ? ids[index] : id) })} className="disabled:opacity-30">↑</button><span className="min-w-0 flex-1 truncate">{item.productName || item.galleryCaption || 'Gallery item'}</span><button onClick={() => collectionAction('collection-item-delete', { itemId: item.itemId })} className="text-red-400">Remove</button></div>)}</div><div className="mt-3 grid gap-2 sm:grid-cols-2"><select defaultValue="" onChange={(event) => { const productId = Number(event.target.value); if (productId) collectionAction('collection-add', { collectionId: collection.id, productId }); }} className="rounded bg-zinc-800 p-2 text-xs"><option value="">Add product…</option>{featuredOptions.products.map((item: any) => <option key={item.id} value={item.id}>{item.name}</option>)}</select><select defaultValue="" onChange={(event) => { const galleryItemId = Number(event.target.value); if (galleryItemId) collectionAction('collection-add', { collectionId: collection.id, galleryItemId }); }} className="rounded bg-zinc-800 p-2 text-xs"><option value="">Add gallery item…</option>{galleryItems.map((item) => <option key={item.id} value={item.id}>{item.caption || item.alt_text || `Item ${item.id}`}</option>)}</select></div></article>)}{!collections.length && <p className="text-sm text-zinc-500">No collections yet.</p>}</div>
            </section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Featured identity</h2>
              <p className="mt-2 text-sm text-zinc-400">Select real content you already created or joined. Ownership is verified again on save.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <FeaturedSelect label="Featured post" value={profile.featured_post_id} options={featuredOptions.posts} labelFor={(item) => item.content.slice(0, 70)} onChange={(value) => setProfile({ ...profile, featured_post_id: value })} />
                <FeaturedSelect label="Featured product" value={profile.featured_product_id} options={featuredOptions.products} labelFor={(item) => item.name} onChange={(value) => setProfile({ ...profile, featured_product_id: value })} />
                <FeaturedSelect label="Featured party" value={profile.featured_party_id} options={featuredOptions.parties} labelFor={(item) => `${item.icon || ''} ${item.name}`} onChange={(value) => setProfile({ ...profile, featured_party_id: value })} />
                <FeaturedSelect label="Featured review" value={profile.featured_review_id} options={featuredOptions.reviews} labelFor={(item) => `${item.title || item.product_name} · ${item.rating}/5`} onChange={(value) => setProfile({ ...profile, featured_review_id: value })} />
              </div>
            </section>
          </div>
          <aside className="space-y-6">
            <section className="rounded-2xl border border-green-500/20 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Profile completion</h2>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-green-500" style={{ width: `${profile.completeness || 0}%` }} /></div>
              <p className="mt-2 text-sm text-zinc-400">{profile.completeness || 0}% complete</p>
              <div className="mt-5 space-y-2 text-sm">
                <CompletionTask complete={Boolean(profile.bio)} label="Add a bio" href={slug ? `/account/profile/${slug}` : '#'} />
                <CompletionTask complete={Boolean(profile.avatar)} label="Add an avatar" href={slug ? `/account/profile/${slug}` : '#'} />
                <CompletionTask complete={Boolean(profile.banner)} label="Add a banner" href={slug ? `/account/profile/${slug}` : '#'} />
                <CompletionTask complete={Boolean(profile.interests?.length)} label="Choose interests" />
                <CompletionTask complete={Boolean(profile.featured_post_id || profile.featured_product_id || profile.featured_party_id || profile.featured_review_id)} label="Choose featured identity content" />
                <CompletionTask complete={Boolean(collections.length)} label="Create a collection" />
              </div>
            </section>
            <section className="rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Last 30 days</h2><div className="mt-5 grid grid-cols-2 gap-3">{[['Profile views','views'],['Product clicks','product_clicks'],['New follows','follows'],['Shares','shares']].map(([label,key]) => <div key={key} className="rounded-lg bg-zinc-950/50 p-4"><p className="text-2xl font-black text-yellow-400">{analytics.totals?.[key] || 0}</p><p className="text-xs text-zinc-500">{label}</p></div>)}</div></section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Public preview</h2><p className="mt-2 text-sm text-zinc-400">Review the profile as another member will see it after saving privacy settings.</p><Link href={`/account/profile/${slug}`} className="mt-5 block rounded-lg bg-zinc-800 px-4 py-3 text-center font-semibold">View public profile</Link></section>
          </aside>
        </div>
      </div>
    </main>
  </>;
}

function CompletionTask({ complete, label, href }: { complete: boolean; label: string; href?: string }) {
  return <div className={`flex items-center gap-2 ${complete ? 'text-green-400' : 'text-zinc-400'}`}><span>{complete ? '✓' : '○'}</span>{href && !complete ? <Link href={href} className="underline decoration-zinc-600 underline-offset-2">{label}</Link> : <span>{label}</span>}</div>;
}

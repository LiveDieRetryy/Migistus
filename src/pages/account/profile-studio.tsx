import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { useEffect, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import ProfileGallery from '@/components/profile/ProfileGallery';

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
  useEffect(() => {
    if (!isAuthenticated) return;
    Promise.all([
      fetch('/api/users/profile', { credentials: 'include' }),
      fetch('/api/profiles/analytics?type=user', { credentials: 'include' }),
      fetch(`/api/profiles/trust?action=collections&ownerId=${user?.id}`, { credentials: 'include' }),
    ]).then(async ([profileResponse, analyticsResponse, collectionsResponse]) => {
      const profileData = await profileResponse.json();
      setProfile(profileData.profile);
      if (analyticsResponse.ok) setAnalytics(await analyticsResponse.json());
      if (collectionsResponse.ok) setCollections((await collectionsResponse.json()).collections || []);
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
      body: JSON.stringify({ operation: 'collection-create', title: collectionTitle, description: collectionDescription, visibility: 'public' }),
    });
    const data = await response.json();
    if (!response.ok) setMessage(data.error || 'Unable to create collection');
    else {
      setCollections((current) => [data.collection, ...current]);
      setCollectionTitle('');
      setCollectionDescription('');
    }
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
                return <div key={section} className="flex items-center gap-3 rounded-lg bg-zinc-950/40 p-3"><button aria-label={`Move ${section} up`} disabled={index === 0} onClick={() => { const next = [...(profile.sectionOrder || profile.section_order || profileSections)]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; setProfile({ ...profile, sectionOrder: next, section_order: next }); }} className="rounded bg-zinc-800 px-2 py-1 disabled:opacity-30">↑</button><button aria-label={`Move ${section} down`} disabled={index === profileSections.length - 1} onClick={() => { const current = [...(profile.sectionOrder || profile.section_order || profileSections)]; [current[index], current[index + 1]] = [current[index + 1], current[index]]; setProfile({ ...profile, sectionOrder: current, section_order: current }); }} className="rounded bg-zinc-800 px-2 py-1 disabled:opacity-30">↓</button><span className="flex-1 capitalize">{section}</span><label className="flex items-center gap-2 text-sm text-zinc-400"><input type="checkbox" checked={hidden} onChange={(event) => { const current = profile.hiddenSections || profile.hidden_sections || []; const next = event.target.checked ? [...current, section] : current.filter((item: string) => item !== section); setProfile({ ...profile, hiddenSections: next, hidden_sections: next }); }} /> Hide from visitors</label></div>;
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
              <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]"><input value={collectionTitle} onChange={(event) => setCollectionTitle(event.target.value)} placeholder="Collection title" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><input value={collectionDescription} onChange={(event) => setCollectionDescription(event.target.value)} placeholder="Short description" className="rounded-lg border border-zinc-700 bg-zinc-800 p-3" /><button onClick={createCollection} disabled={collectionTitle.trim().length < 3} className="rounded-lg bg-yellow-500 px-5 font-bold text-black disabled:opacity-50">Create</button></div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">{collections.map((collection) => <article key={collection.id} className="rounded-lg border border-zinc-700 bg-zinc-950/40 p-4"><h3 className="font-semibold">{collection.title}</h3><p className="mt-1 text-sm text-zinc-400">{collection.description}</p><p className="mt-2 text-xs capitalize text-zinc-500">{collection.visibility} · {collection.items?.length || 0} items</p></article>)}{!collections.length && <p className="text-sm text-zinc-500">No collections yet.</p>}</div>
            </section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6">
              <h2 className="text-xl font-bold">Featured identity</h2>
              <p className="mt-2 text-sm text-zinc-400">Use the numeric IDs from content you own. Invalid or unowned content is rejected.</p>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {[['featured_post_id','Featured post'],['featured_product_id','Featured product'],['featured_party_id','Featured party'],['featured_review_id','Featured review']].map(([key,label]) => <label key={key} className="text-sm text-zinc-400">{label}<input type="number" min={1} value={profile[key] || ''} onChange={(e) => setProfile({ ...profile, [key]: e.target.value ? Number(e.target.value) : null })} className="mt-2 w-full rounded-lg border border-zinc-700 bg-zinc-800 p-3 text-white" /></label>)}
              </div>
            </section>
          </div>
          <aside className="space-y-6">
            <section className="rounded-2xl border border-yellow-500/20 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Last 30 days</h2><div className="mt-5 grid grid-cols-2 gap-3">{[['Profile views','views'],['Product clicks','product_clicks'],['New follows','follows'],['Shares','shares']].map(([label,key]) => <div key={key} className="rounded-lg bg-zinc-950/50 p-4"><p className="text-2xl font-black text-yellow-400">{analytics.totals?.[key] || 0}</p><p className="text-xs text-zinc-500">{label}</p></div>)}</div></section>
            <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-6"><h2 className="text-xl font-bold">Public preview</h2><p className="mt-2 text-sm text-zinc-400">Review the profile as another member will see it after saving privacy settings.</p><Link href={`/account/profile/${slug}`} className="mt-5 block rounded-lg bg-zinc-800 px-4 py-3 text-center font-semibold">View public profile</Link></section>
          </aside>
        </div>
      </div>
    </main>
  </>;
}

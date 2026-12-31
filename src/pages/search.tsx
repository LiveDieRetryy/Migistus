import { FormEvent, useEffect, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import MainNavbar from '@/components/nav/MainNavbar';
import { Search, Bookmark, SlidersHorizontal, Sparkles } from 'lucide-react';

export default function SearchPage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [results, setResults] = useState<any[]>([]);
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [saved, setSaved] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const runSearch = async (value: string, selectedCategory = category) => {
    if (!value.trim()) return;
    setLoading(true);
    const response = await fetch(`/api/search?q=${encodeURIComponent(value)}&type=product&limit=40`);
    const data = await response.json();
    const filtered = selectedCategory === 'all'
      ? data.results || []
      : (data.results || []).filter((item: any) => item.category === selectedCategory);
    setResults(filtered);
    setLoading(false);
  };

  useEffect(() => {
    const initial = typeof router.query.q === 'string' ? router.query.q : '';
    if (initial) {
      setQuery(initial);
      runSearch(initial);
    }
    fetch('/api/recommendations?type=product&limit=8')
      .then(async (response) => response.ok ? response.json() : { recommendations: [] })
      .then((data) => setRecommendations(data.recommendations || []))
      .catch(() => undefined);
    fetch('/api/saved-searches')
      .then(async (response) => response.ok ? response.json() : { savedSearches: [] })
      .then((data) => setSaved(data.savedSearches || []))
      .catch(() => undefined);
  }, [router.query.q]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    router.push(`/search?q=${encodeURIComponent(query)}`, undefined, { shallow: true });
    runSearch(query);
  };

  const saveSearch = async () => {
    if (!query.trim()) return;
    const response = await fetch('/api/saved-searches', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: query.trim().slice(0, 100),
        query: query.trim(),
        filters: { category },
      }),
    });
    if (response.ok) {
      const data = await response.json();
      setSaved((current) => [data.savedSearch, ...current]);
    }
  };

  const categories = Array.from(new Set([...results, ...recommendations].map((item) => item.category).filter(Boolean)));

  const renderCard = (item: any) => (
    <Link key={`${item.entity_type}-${item.entity_id}`} href={`/products/${item.slug}`} className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900 transition hover:border-yellow-500/40">
      <div className="aspect-video bg-zinc-800">
        {item.image ? <img src={item.image} alt={item.title} className="h-full w-full object-cover" /> : <div className="flex h-full items-center justify-center text-zinc-600">MIGISTUS</div>}
      </div>
      <div className="p-4">
        <div className="text-xs uppercase tracking-wide text-yellow-400">{item.category || 'Product'}</div>
        <h2 className="mt-2 font-bold text-white">{item.title}</h2>
        <div className="mt-2 flex items-center justify-between text-sm">
          <span className="font-semibold text-yellow-300">${Number(item.price || 0).toFixed(2)}</span>
          <span className="text-zinc-500">{Number(item.votes || 0)} votes</span>
        </div>
        {item.reason && <p className="mt-3 text-xs text-zinc-400">{item.reason}</p>}
      </div>
    </Link>
  );

  return (
    <>
      <Head>
        <title>{query ? `${query} - Search MIGISTUS` : 'Search Products - MIGISTUS'}</title>
        <meta name="robots" content="noindex,follow" />
      </Head>
      <MainNavbar />
      <main className="min-h-screen bg-zinc-950 px-4 py-10 text-white">
        <div className="mx-auto max-w-7xl">
          <h1 className="text-4xl font-black text-white">Find your next guild buy</h1>
          <p className="mt-2 text-zinc-400">Search live community products, save filters, and discover products matched to your activity.</p>
          <form onSubmit={submit} className="mt-7 flex flex-col gap-3 md:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-500" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search products, categories, and descriptions" className="w-full rounded-xl border border-zinc-700 bg-zinc-900 py-4 pl-12 pr-4 text-white outline-none focus:border-yellow-500" />
            </div>
            <button className="rounded-xl bg-yellow-500 px-8 py-4 font-bold text-black hover:bg-yellow-400">Search</button>
            <button type="button" onClick={saveSearch} className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900 px-5 py-4 text-zinc-300 hover:border-yellow-500/40">
              <Bookmark className="h-5 w-5" /> Save
            </button>
          </form>

          {categories.length > 0 && (
            <div className="mt-5 flex items-center gap-2 overflow-x-auto">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-zinc-500" />
              {['all', ...categories].map((item) => (
                <button key={item} onClick={() => { setCategory(item); if (query) runSearch(query, item); }} className={`whitespace-nowrap rounded-full px-4 py-2 text-sm ${category === item ? 'bg-yellow-500 text-black' : 'bg-zinc-900 text-zinc-300'}`}>
                  {item === 'all' ? 'All categories' : item}
                </button>
              ))}
            </div>
          )}

          {saved.length > 0 && (
            <div className="mt-6 flex flex-wrap gap-2">
              <span className="py-2 text-xs font-bold uppercase tracking-wide text-zinc-500">Saved searches</span>
              {saved.slice(0, 6).map((item) => (
                <button key={item.id} onClick={() => { const savedCategory = item.filters?.category || 'all'; setQuery(item.query); setCategory(savedCategory); runSearch(item.query, savedCategory); }} className="rounded-full border border-zinc-700 px-3 py-2 text-sm text-zinc-300 hover:border-yellow-500">
                  {item.name}
                </button>
              ))}
            </div>
          )}

          {!loading && results.length > 0 && (
            <section className="mt-10">
              <h2 className="text-2xl font-bold">{results.length} results for “{query}”</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{results.map(renderCard)}</div>
            </section>
          )}

          {!loading && query && results.length === 0 && (
            <div className="mt-10 rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-zinc-400">No products matched that search.</div>
          )}

          {recommendations.length > 0 && (
            <section className="mt-12">
              <h2 className="flex items-center gap-2 text-2xl font-bold"><Sparkles className="h-6 w-6 text-yellow-400" /> Recommended for your guild</h2>
              <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">{recommendations.map(renderCard)}</div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}

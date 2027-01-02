import Head from 'next/head';
import Link from 'next/link';
import MainNavbar from '@/components/nav/MainNavbar';
import { useAuth } from '@/context/AuthContext';
import { useEffect, useState } from 'react';

type Dashboard = {
  profile: {
    points: number;
    weeklyContributions: number;
    rank: { name: string; level: number; next: number | null; progress: number };
    achievements: any[];
    quests: any[];
  };
  events: any[];
  parties: any[];
  activity: any[];
  leaderboard: any[];
};

const contributionLabel: Record<string, string> = {
  community_contribution: 'shared with the community',
  product_participation: 'supported a guild product',
  verified_review: 'published a verified review',
  connection_created: 'welcomed a new guild connection',
  party_created: 'raised a party banner',
  event_participation: 'joined a guild event',
  mentorship_completed: 'completed a mentorship',
  onboarding_completed: 'completed Guild Guide onboarding',
  quest_reward: 'completed a guild quest',
};

export default function GuildHallPage() {
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const [data, setData] = useState<Dashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [claiming, setClaiming] = useState<number | null>(null);

  const load = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    const response = await fetch('/api/guild/dashboard', { credentials: 'include' });
    const payload = await response.json();
    if (!response.ok) setError(payload.error || 'Unable to enter the Guild Hall');
    else {
      setData(payload);
      setError('');
    }
    setLoading(false);
  };

  useEffect(() => { if (!authLoading && isAuthenticated) load(); }, [authLoading, isAuthenticated]);

  const claim = async (questId: number) => {
    setClaiming(questId);
    const response = await fetch('/api/guild/quests/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ questId }),
    });
    const payload = await response.json();
    setClaiming(null);
    if (!response.ok) setError(payload.error || 'Unable to claim this quest');
    else await load();
  };

  return (
    <>
      <Head>
        <title>Guild Hall - MIGISTUS</title>
        <meta name="description" content="Gather, contribute, join parties, attend events, and grow your MIGISTUS guild rank." />
      </Head>
      <MainNavbar />
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,#3f2c16_0,#18181b_35%,#09090b_75%)] px-4 py-10 text-white">
        <div className="mx-auto max-w-7xl">
          <section className="relative overflow-hidden rounded-3xl border border-yellow-500/30 bg-zinc-950/80 px-6 py-10 shadow-2xl shadow-black/40 sm:px-10">
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_20%,rgba(250,204,21,.18),transparent_35%)]" />
            <div className="relative grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">
              <div>
                <p className="text-sm font-bold uppercase tracking-[.3em] text-yellow-400">MIGISTUS Community</p>
                <h1 className="mt-3 text-4xl font-black sm:text-6xl">The Guild Hall</h1>
                <p className="mt-4 max-w-2xl text-lg text-zinc-300">A shared home for member parties, community events, trusted reviews, product missions, mentorship, and earned reputation.</p>
                <nav className="mt-6 flex flex-wrap gap-3" aria-label="Guild Hall navigation">
                  <Link href="/community/social" className="rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black">Open Guild Feed</Link>
                  <Link href="/community/parties" className="rounded-lg border border-yellow-500/30 bg-zinc-900 px-5 py-3 font-bold">Find a Party</Link>
                  <Link href="/community/events" className="rounded-lg border border-yellow-500/30 bg-zinc-900 px-5 py-3 font-bold">Guild Events</Link>
                  <Link href="/community/mentors" className="rounded-lg border border-yellow-500/30 bg-zinc-900 px-5 py-3 font-bold">Find a Guide</Link>
                  <Link href="/community/governance" className="rounded-lg border border-yellow-500/30 bg-zinc-900 px-5 py-3 font-bold">Guild Proposals</Link>
                  <Link href="/community/members-list" className="rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-3 font-bold">Member Directory</Link>
                  <Link href="/community/discover" className="rounded-lg border border-zinc-700 bg-zinc-900 px-5 py-3 font-bold">Discover Profiles</Link>
                </nav>
              </div>
              <div className="w-full rounded-2xl border border-yellow-500/25 bg-black/40 p-6 lg:w-80">
                {!isAuthenticated ? (
                  <>
                    <p className="text-xl font-bold">Enter the guild</p>
                    <p className="mt-2 text-sm text-zinc-400">Sign in to earn rank, complete quests, join parties, and RSVP for events.</p>
                    <Link href="/login?redirect=/community" className="mt-5 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Sign In</Link>
                  </>
                ) : data ? (
                  <>
                    <div className="flex items-center gap-4">
                      <div className="flex h-16 w-16 items-center justify-center rounded-full border-2 border-yellow-500 bg-yellow-500/10 text-2xl">{user?.avatar ? <img src={user.avatar} alt="" className="h-full w-full rounded-full object-cover" /> : '🛡️'}</div>
                      <div><p className="font-bold">{user?.username}</p><p className="text-sm text-yellow-400">{data.profile.rank.name} · Level {data.profile.rank.level}</p></div>
                    </div>
                    <div className="mt-5 flex justify-between text-sm"><span className="text-zinc-400">Contribution points</span><strong>{data.profile.points}</strong></div>
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-yellow-500" style={{ width: `${data.profile.rank.progress}%` }} /></div>
                    <p className="mt-2 text-xs text-zinc-500">{data.profile.rank.next ? `${data.profile.rank.next - data.profile.points} points to next rank` : 'Maximum guild rank reached'}</p>
                  </>
                ) : <p className="text-zinc-400">{loading ? 'Opening the Hall...' : 'Guild profile unavailable.'}</p>}
              </div>
            </div>
          </section>

          {error && <div role="alert" className="mt-6 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}

          {isAuthenticated && data && (
            <>
              <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Stat icon="⚡" label="Weekly contributions" value={data.profile.weeklyContributions} />
                <Stat icon="🏆" label="Achievements" value={data.profile.achievements.length} />
                <Stat icon="🏟️" label="Upcoming events" value={data.events.length} />
                <Stat icon="🚩" label="Open parties" value={data.parties.length} />
              </section>

              <div className="mt-8 grid gap-8 lg:grid-cols-[1.35fr_.75fr]">
                <div className="space-y-8">
                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
                    <div className="flex items-center justify-between">
                      <div><p className="text-sm uppercase tracking-widest text-yellow-500">Guild objectives</p><h2 className="mt-1 text-2xl font-bold">Quest board</h2></div>
                      <span className="text-sm text-zinc-500">Rewarded once per cadence</span>
                    </div>
                    <div className="mt-5 grid gap-4 md:grid-cols-2">
                      {data.profile.quests.slice(0, 6).map((quest) => {
                        const complete = Boolean(quest.completed_at);
                        return (
                          <article key={quest.id} className="rounded-xl border border-zinc-700 bg-zinc-950/50 p-5">
                            <div className="flex gap-3"><span className="text-2xl">{quest.icon}</span><div><h3 className="font-bold">{quest.name}</h3><p className="mt-1 text-sm text-zinc-400">{quest.description}</p></div></div>
                            <div className="mt-5 flex items-center gap-3">
                              <div className="h-2 flex-1 overflow-hidden rounded-full bg-zinc-800"><div className="h-full bg-yellow-500" style={{ width: `${Math.min(100, Number(quest.current_count || 0) / Number(quest.target_count) * 100)}%` }} /></div>
                              <span className="text-xs text-zinc-400">{quest.current_count}/{quest.target_count}</span>
                            </div>
                            <div className="mt-4 flex items-center justify-between text-sm">
                              <span className="text-yellow-300">+{quest.reward_points} points</span>
                              {complete && !quest.reward_claimed_at ? (
                                <button disabled={claiming === quest.id} onClick={() => claim(quest.id)} className="rounded bg-yellow-500 px-3 py-1.5 font-bold text-black disabled:opacity-50">{claiming === quest.id ? 'Claiming...' : 'Claim reward'}</button>
                              ) : <span className={complete ? 'text-green-400' : 'text-zinc-500'}>{quest.reward_claimed_at ? 'Completed' : quest.cadence === 'one_time' ? 'Permanent' : quest.cadence}</span>}
                            </div>
                          </article>
                        );
                      })}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
                    <div className="flex items-center justify-between"><h2 className="text-2xl font-bold">Upcoming gatherings</h2><Link href="/community/events" className="text-sm font-semibold text-yellow-400">View all</Link></div>
                    <div className="mt-5 space-y-3">
                      {data.events.length ? data.events.map((event) => (
                        <article key={event.id} className="flex flex-col gap-3 rounded-xl border border-zinc-700 bg-zinc-950/50 p-4 sm:flex-row sm:items-center sm:justify-between">
                          <div><p className="text-xs uppercase tracking-widest text-purple-300">{event.event_type}</p><h3 className="mt-1 font-bold">{event.title}</h3><p className="mt-1 text-sm text-zinc-400">{new Date(event.starts_at).toLocaleString()} · {event.attendee_count} attending</p></div>
                          <Link href={`/community/events?event=${event.id}`} className="rounded-lg bg-zinc-800 px-4 py-2 text-center font-semibold">View event</Link>
                        </article>
                      )) : <p className="text-zinc-500">No gatherings are scheduled. Eligible Guild Initiates can host one.</p>}
                    </div>
                  </section>
                </div>

                <aside className="space-y-8">
                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
                    <h2 className="text-xl font-bold">Guild leaderboard</h2>
                    <div className="mt-4 space-y-3">
                      {data.leaderboard.map((member, index) => (
                        <div key={member.user_id} className="flex items-center gap-3 rounded-lg bg-zinc-950/40 p-3">
                          <span className={`w-5 font-bold ${index < 3 ? 'text-yellow-400' : 'text-zinc-500'}`}>{index + 1}</span>
                          <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-full bg-zinc-800">{member.avatar ? <img src={member.avatar} alt="" className="h-full w-full object-cover" /> : '👤'}</div>
                          <span className="min-w-0 flex-1 truncate font-semibold">{member.username}</span>
                          <span className="text-sm text-yellow-300">{member.points}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6">
                    <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Guild activity</h2><Link href="/community/social" className="text-sm text-yellow-400">Feed</Link></div>
                    <div className="mt-4 space-y-4">
                      {data.activity.slice(0, 10).map((item) => (
                        <div key={item.id} className="border-b border-zinc-800 pb-3 text-sm">
                          <span className="font-semibold text-white">{item.username}</span>{' '}
                          <span className="text-zinc-400">{contributionLabel[item.contribution_type] || 'contributed to the guild'}</span>
                          <p className="mt-1 text-xs text-zinc-600">{new Date(item.created_at).toLocaleString()} · +{item.points} points</p>
                        </div>
                      ))}
                    </div>
                  </section>

                  <section className="rounded-2xl border border-yellow-500/20 bg-yellow-500/5 p-6">
                    <h2 className="text-xl font-bold">Raise your own banner</h2>
                    <p className="mt-2 text-sm text-zinc-400">Start a party around a game, product category, collection, location, or community goal.</p>
                    <Link href="/community/parties" className="mt-5 block rounded-lg bg-yellow-500 px-4 py-3 text-center font-bold text-black">Create or join a party</Link>
                  </section>
                </aside>
              </div>
            </>
          )}
        </div>
      </main>
    </>
  );
}

function Stat({ icon, label, value }: { icon: string; label: string; value: number }) {
  return <div className="rounded-xl border border-zinc-800 bg-zinc-900/80 p-5"><div className="text-2xl">{icon}</div><p className="mt-3 text-2xl font-black text-yellow-400">{value}</p><p className="text-sm text-zinc-400">{label}</p></div>;
}

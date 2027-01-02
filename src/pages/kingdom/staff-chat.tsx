import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from 'react';
import Head from 'next/head';
import DashboardLayout from '@/components/DashboardLayout';
import { useAuth } from '@/context/AuthContext';

type Channel = {
  id: string;
  name: string;
  description?: string;
  channel_type: 'group' | 'role' | 'direct';
  role_scope?: string;
  unread_count?: number;
  members?: Array<{ id: number; username: string; role: string }>;
};

type StaffMessage = {
  id: number;
  channel_id: string;
  sender_id: number;
  sender_name: string;
  sender_avatar?: string;
  sender_role: string;
  content: string;
  reply_to_id?: number;
  pinned: boolean;
  deleted_at?: string;
  created_at: string;
  reactions: Array<{ emoji: string; user_id: number }>;
  attachments: Array<{ id: string; file_name: string; mime_type: string; file_size: number }>;
};

const REACTIONS = ['👍', '❤️', '👀', '✅', '🔥'];

function channelName(channel: Channel, currentUserId: number) {
  if (channel.channel_type !== 'direct') return `# ${channel.name}`;
  const peer = channel.members?.find((member) => Number(member.id) !== currentUserId);
  return peer?.username || 'Direct message';
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export default function KingdomStaffChat() {
  const { user } = useAuth();
  const [channels, setChannels] = useState<Channel[]>([]);
  const [staff, setStaff] = useState<any[]>([]);
  const [activeChannelId, setActiveChannelId] = useState('');
  const [messages, setMessages] = useState<StaffMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [replyTo, setReplyTo] = useState<StaffMessage | null>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [mobileSidebar, setMobileSidebar] = useState(true);
  const [pinnedOnly, setPinnedOnly] = useState(false);
  const [moderationChannels, setModerationChannels] = useState<Channel[]>([]);
  const [moderationMode, setModerationMode] = useState(false);
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const bottomRef = useRef<HTMLDivElement>(null);

  const activeChannel = [...channels, ...moderationChannels]
    .find((channel) => channel.id === activeChannelId);

  const loadChannels = async () => {
    const requests = [
      fetch('/api/admin/staff-chat'),
      fetch('/api/admin/staff-chat?action=staff'),
    ];
    if (user?.isMasterAdmin) requests.push(fetch('/api/admin/staff-chat?action=moderation'));
    const [channelResponse, staffResponse, moderationResponse] = await Promise.all(requests);
    if (channelResponse.ok) {
      const data = await channelResponse.json();
      setChannels(data.channels || []);
      if (!activeChannelId && data.channels?.[0]) setActiveChannelId(data.channels[0].id);
    }
    if (staffResponse.ok) setStaff((await staffResponse.json()).staff || []);
    if (moderationResponse?.ok) {
      setModerationChannels((await moderationResponse.json()).channels || []);
    }
  };

  const loadMessages = async (scroll = false) => {
    if (!activeChannelId) return;
    const query = new URLSearchParams({ action: 'messages', channelId: activeChannelId });
    if (search) query.set('search', search);
    if (moderationMode) query.set('moderation', '1');
    const response = await fetch(`/api/admin/staff-chat?${query.toString()}`, { cache: 'no-store' });
    if (!response.ok) return;
    const data = await response.json();
    setMessages(data.messages || []);
    if (scroll) setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
  };

  useEffect(() => {
    Promise.all([loadChannels()]).finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!activeChannelId) return;
    void loadMessages(true);
    void fetch('/api/admin/staff-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'read', channelId: activeChannelId }),
    });
    const interval = setInterval(() => void loadMessages(false), 3000);
    return () => clearInterval(interval);
  }, [activeChannelId, moderationMode, search]);

  useEffect(() => {
    if (!activeChannelId) return;
    const loadPresence = async () => {
      const response = await fetch(`/api/admin/staff-chat?action=presence&channelId=${activeChannelId}`);
      if (!response.ok) return;
      const data = await response.json();
      setTypingUsers((data.presence || [])
        .filter((item: any) =>
          Number(item.user_id) !== Number(user?.id)
          && item.typing_at
          && Date.now() - new Date(item.typing_at).getTime() < 8000
        )
        .map((item: any) => item.username));
    };
    void loadPresence();
    const timer = setInterval(loadPresence, 3000);
    return () => clearInterval(timer);
  }, [activeChannelId, user?.id]);

  useEffect(() => {
    const interval = setInterval(() => void loadChannels(), 12000);
    return () => clearInterval(interval);
  }, [activeChannelId]);

  const visibleMessages = useMemo(
    () => pinnedOnly ? messages.filter((message) => message.pinned) : messages,
    [messages, pinnedOnly]
  );

  const openDirect = async (recipientId: number) => {
    const response = await fetch('/api/admin/staff-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'direct', recipientId }),
    });
    const data = await response.json();
    if (!response.ok) return;
    await loadChannels();
    setActiveChannelId(data.channelId);
    setMobileSidebar(false);
  };

  const sendMessage = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.trim() && !file) return;
    setSending(true);
    try {
      const response = await fetch('/api/admin/staff-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channelId: activeChannelId,
          content: draft.trim() || '[Attachment]',
          replyToId: replyTo?.id,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to send message');
      if (file) {
        const form = new FormData();
        form.append('messageId', String(data.message.id));
        form.append('file', file);
        const uploadResponse = await fetch('/api/admin/staff-chat-upload', {
          method: 'POST',
          body: form,
        });
        if (!uploadResponse.ok) {
          throw new Error((await uploadResponse.json()).error || 'Message sent but attachment upload failed');
        }
      }
      setDraft('');
      setFile(null);
      setReplyTo(null);
      await loadMessages(true);
      await loadChannels();
    } catch (error) {
      alert(error instanceof Error ? error.message : 'Failed to send message');
    } finally {
      setSending(false);
    }
  };

  const messageAction = async (action: string, message: StaffMessage, emoji?: string) => {
    const response = await fetch('/api/admin/staff-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, messageId: message.id, emoji }),
    });
    if (response.ok) await loadMessages();
  };

  const deleteMessage = async (message: StaffMessage) => {
    if (!confirm('Remove this message?')) return;
    const response = await fetch('/api/admin/staff-chat', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messageId: message.id }),
    });
    if (response.ok) await loadMessages();
  };

  const groups = channels.filter((channel) => channel.channel_type === 'group');
  const roleChannels = channels.filter((channel) => channel.channel_type === 'role');
  const directs = channels.filter((channel) => channel.channel_type === 'direct');

  return (
    <DashboardLayout>
      <Head><title>Staff Comms - MIGISTUS Kingdom</title></Head>
      <main className="flex h-[calc(100vh-4.5rem)] min-h-[650px] overflow-hidden bg-zinc-950 text-white">
        <aside className={`${mobileSidebar ? 'flex' : 'hidden'} w-full shrink-0 flex-col border-r border-zinc-800 bg-zinc-950 md:flex md:w-72`}>
          <div className="border-b border-zinc-800 p-4">
            <div className="flex items-center justify-between">
              <div><p className="text-xs uppercase tracking-[.25em] text-yellow-400">Kingdom</p><h1 className="text-xl font-bold">Staff Comms</h1></div>
              <button onClick={() => setMobileSidebar(false)} className="text-zinc-400 md:hidden">×</button>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-3">
            <ChannelGroup
              label="Channels"
              channels={groups}
              active={activeChannelId}
              onSelect={(id) => { setModerationMode(false); setActiveChannelId(id); setMobileSidebar(false); }}
              currentUserId={Number(user?.id || 0)}
            />
            {roleChannels.length > 0 && <ChannelGroup label="Role rooms" channels={roleChannels} active={activeChannelId} onSelect={(id) => { setModerationMode(false); setActiveChannelId(id); setMobileSidebar(false); }} currentUserId={Number(user?.id || 0)} />}
            <ChannelGroup label="Direct messages" channels={directs} active={activeChannelId} onSelect={(id) => { setModerationMode(false); setActiveChannelId(id); setMobileSidebar(false); }} currentUserId={Number(user?.id || 0)} />
            {user?.isMasterAdmin && moderationChannels.length > 0 && (
              <ChannelGroup
                label="Master moderation review"
                channels={moderationChannels}
                active={activeChannelId}
                onSelect={(id) => { setModerationMode(true); setActiveChannelId(id); setMobileSidebar(false); }}
                currentUserId={Number(user?.id || 0)}
              />
            )}
            <div className="mt-5">
              <p className="px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">Start a direct message</p>
              <div className="mt-2 space-y-1">
                {staff.map((member) => (
                  <button key={member.id} onClick={() => openDirect(member.id)} className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm text-zinc-300 hover:bg-zinc-800">
                    <span className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-700 text-xs">{member.username.slice(0, 1).toUpperCase()}</span>
                    <span className="min-w-0 flex-1 truncate">{member.username}</span>
                    <span className="text-xs text-zinc-500">{member.role}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </aside>

        <section className={`${mobileSidebar ? 'hidden md:flex' : 'flex'} min-w-0 flex-1 flex-col`}>
          <header className="flex items-center gap-3 border-b border-zinc-800 bg-zinc-950/95 px-4 py-3">
            <button onClick={() => setMobileSidebar(true)} className="rounded-lg border border-zinc-700 px-3 py-1.5 md:hidden">☰</button>
            <div className="min-w-0 flex-1">
              <h2 className="truncate font-semibold">{activeChannel ? channelName(activeChannel, Number(user?.id || 0)) : 'Staff Comms'}</h2>
              <p className="truncate text-xs text-zinc-500">{activeChannel?.description || (activeChannel?.channel_type === 'direct' ? 'Private staff conversation' : '')}</p>
            </div>
            <button onClick={() => setPinnedOnly((value) => !value)} className={`rounded-lg border px-3 py-1.5 text-xs ${pinnedOnly ? 'border-yellow-500/50 bg-yellow-500/10 text-yellow-300' : 'border-zinc-700 text-zinc-400'}`}>📌 Pinned</button>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search messages" className="hidden w-52 rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-yellow-500 sm:block" />
          </header>

          <div className="flex-1 overflow-y-auto px-3 py-4 md:px-6">
            {loading && <p className="text-sm text-zinc-500">Loading staff channels…</p>}
            {!loading && visibleMessages.length === 0 && <div className="mt-20 text-center text-zinc-500"><p className="text-3xl">💬</p><p className="mt-3">{search ? 'No matching messages.' : pinnedOnly ? 'No pinned messages yet.' : 'Start the conversation.'}</p></div>}
            <div className="mx-auto max-w-5xl space-y-4">
              {visibleMessages.map((message) => {
                const own = Number(message.sender_id) === Number(user?.id);
                return (
                  <article key={message.id} className={`group flex gap-3 ${own ? 'flex-row-reverse' : ''}`}>
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-zinc-800 text-sm font-semibold">{message.sender_name?.slice(0, 1).toUpperCase()}</div>
                    <div className={`max-w-[78%] ${own ? 'text-right' : ''}`}>
                      <div className={`mb-1 flex items-center gap-2 text-xs text-zinc-500 ${own ? 'justify-end' : ''}`}>
                        <span className="font-medium text-zinc-300">{message.sender_name}</span>
                        <span>{message.sender_role}</span>
                        <span>{new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                        {message.pinned && <span className="text-yellow-400">📌</span>}
                      </div>
                      <div className={`inline-block rounded-2xl px-4 py-3 text-left text-sm leading-6 ${own ? 'bg-yellow-500 text-black' : 'bg-zinc-800 text-zinc-100'} ${message.deleted_at ? 'italic opacity-60' : ''}`}>
                        {message.reply_to_id && <p className="mb-2 border-l-2 border-current/30 pl-2 text-xs opacity-70">Reply to #{message.reply_to_id}</p>}
                        <p className="whitespace-pre-wrap break-words">{message.content}</p>
                        {message.attachments?.map((attachment) => (
                          <a key={attachment.id} href={`/api/admin/staff-chat-download?id=${attachment.id}${moderationMode ? '&moderation=1' : ''}`} target="_blank" rel="noreferrer" className="mt-3 flex items-center gap-2 rounded-lg border border-current/20 px-3 py-2 text-xs underline">
                            📎 {attachment.file_name} · {formatBytes(attachment.file_size)}
                          </a>
                        ))}
                      </div>
                      <div className={`mt-1 flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 ${own ? 'justify-end' : ''}`}>
                        {REACTIONS.map((emoji) => <button key={emoji} onClick={() => messageAction('reaction', message, emoji)} className="rounded px-1.5 py-0.5 text-xs hover:bg-zinc-800">{emoji}</button>)}
                        <button onClick={() => setReplyTo(message)} className="rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:bg-zinc-800">Reply</button>
                        <button onClick={() => messageAction('pin', message)} className="rounded px-1.5 py-0.5 text-xs text-zinc-400 hover:bg-zinc-800">Pin</button>
                        {!moderationMode && !message.deleted_at && (own || user?.isMasterAdmin) && <button onClick={() => deleteMessage(message)} className="rounded px-1.5 py-0.5 text-xs text-red-400 hover:bg-zinc-800">Delete</button>}
                      </div>
                      {message.reactions?.length > 0 && (
                        <div className={`mt-1 flex flex-wrap gap-1 ${own ? 'justify-end' : ''}`}>
                          {Object.entries(message.reactions.reduce<Record<string, number>>((counts, reaction) => ({ ...counts, [reaction.emoji]: (counts[reaction.emoji] || 0) + 1 }), {})).map(([emoji, count]) => (
                            <span key={emoji} className="rounded-full border border-zinc-700 bg-zinc-900 px-2 py-0.5 text-xs">{emoji} {count}</span>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="border-t border-zinc-800 bg-zinc-950 p-3 md:p-4">
            {moderationMode && (
              <div className="mx-auto mb-2 max-w-5xl rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                Master Admin review mode. Reading is audited and sending is disabled.
              </div>
            )}
            {replyTo && <div className="mx-auto mb-2 flex max-w-5xl items-center justify-between rounded-lg border border-yellow-500/20 bg-yellow-500/5 px-3 py-2 text-xs text-yellow-200"><span>Replying to {replyTo.sender_name}: {replyTo.content.slice(0, 80)}</span><button onClick={() => setReplyTo(null)}>×</button></div>}
            {file && <div className="mx-auto mb-2 flex max-w-5xl items-center justify-between rounded-lg border border-zinc-700 px-3 py-2 text-xs text-zinc-300"><span>📎 {file.name} · {formatBytes(file.size)}</span><button onClick={() => setFile(null)}>×</button></div>}
            <form onSubmit={sendMessage} className="mx-auto flex max-w-5xl items-end gap-2">
              <label className="cursor-pointer rounded-lg border border-zinc-700 p-3 text-zinc-400 hover:bg-zinc-900">
                📎
                <input type="file" className="hidden" onChange={(event: ChangeEvent<HTMLInputElement>) => setFile(event.target.files?.[0] || null)} />
              </label>
              <textarea
                disabled={moderationMode}
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                  if (activeChannelId && event.target.value) {
                    void fetch('/api/admin/staff-chat', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ action: 'typing', channelId: activeChannelId }),
                    });
                  }
                }}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey) {
                    event.preventDefault();
                    event.currentTarget.form?.requestSubmit();
                  }
                }}
                rows={2}
                maxLength={8000}
                placeholder={activeChannel ? `Message ${channelName(activeChannel, Number(user?.id || 0))}` : 'Select a channel'}
                className="min-h-[48px] flex-1 resize-none rounded-lg border border-zinc-700 bg-zinc-900 px-3 py-3 text-sm outline-none focus:border-yellow-500"
              />
              <button disabled={sending || !activeChannelId || moderationMode} className="rounded-lg bg-yellow-500 px-5 py-3 text-sm font-bold text-black disabled:opacity-50">{sending ? 'Sending…' : 'Send'}</button>
            </form>
            {typingUsers.length > 0 && (
              <p className="mx-auto mt-2 max-w-5xl text-xs text-zinc-500">
                {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing…
              </p>
            )}
          </div>
        </section>
      </main>
    </DashboardLayout>
  );
}

function ChannelGroup({
  label,
  channels,
  active,
  onSelect,
  currentUserId,
}: {
  label: string;
  channels: Channel[];
  active: string;
  onSelect: (id: string) => void;
  currentUserId: number;
}) {
  if (channels.length === 0) return null;
  return (
    <div className="mb-5">
      <p className="px-2 text-xs font-semibold uppercase tracking-wider text-zinc-500">{label}</p>
      <div className="mt-2 space-y-1">
        {channels.map((channel) => (
          <button key={channel.id} onClick={() => onSelect(channel.id)} className={`flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm ${active === channel.id ? 'bg-yellow-500/10 text-yellow-300' : 'text-zinc-300 hover:bg-zinc-800'}`}>
            <span className="min-w-0 flex-1 truncate">{channelName(channel, currentUserId)}</span>
            {!!channel.unread_count && <span className="rounded-full bg-yellow-500 px-1.5 text-[10px] font-bold text-black">{Number(channel.unread_count) > 99 ? '99+' : channel.unread_count}</span>}
          </button>
        ))}
      </div>
    </div>
  );
}

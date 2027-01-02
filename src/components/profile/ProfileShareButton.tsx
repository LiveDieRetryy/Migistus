import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

export default function ProfileShareButton({ profileType, profileId, title, description }: {
  profileType: 'user' | 'supplier';
  profileId: number;
  title: string;
  description: string;
}) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState('');
  const [message, setMessage] = useState('');
  const url = typeof window === 'undefined' ? '' : window.location.href.split('#')[0];
  useEffect(() => {
    if (open && url) QRCode.toDataURL(url, { margin: 1, width: 240, color: { dark: '#18181b', light: '#ffffff' } }).then(setQr);
  }, [open, url]);
  const track = async (source: string) => {
    await fetch('/api/profiles/trust', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        operation: 'share',
        profileType,
        profileId,
        source,
        referralCode: new URL(url).searchParams.get('ref') || undefined,
      }),
    });
    await fetch('/api/profiles/analytics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: profileType, profileId, event: 'shares' }),
    });
  };
  const share = async () => {
    if (navigator.share) {
      await navigator.share({ title, text: description, url });
      await track('native');
    } else {
      setOpen(true);
    }
  };
  const copy = async () => {
    await navigator.clipboard.writeText(url);
    await track('copy');
    setMessage('Profile link copied.');
  };
  return <>
    <button onClick={share} className="rounded-lg bg-zinc-800 px-4 py-2 text-sm font-semibold hover:bg-zinc-700">Share Profile</button>
    {open && <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 p-4" role="dialog" aria-modal="true" aria-labelledby="share-title">
      <div className="w-full max-w-sm rounded-2xl border border-zinc-700 bg-zinc-900 p-6 text-center text-white">
        <h2 id="share-title" className="text-xl font-bold">Share {title}</h2>
        <p className="mt-2 text-sm text-zinc-400">Scan the QR code or copy a privacy-safe profile link.</p>
        {qr && <img src={qr} alt={`QR code for ${title}`} className="mx-auto mt-5 rounded-lg" />}
        <button onClick={copy} className="mt-5 w-full rounded-lg bg-yellow-500 px-4 py-3 font-bold text-black">Copy Link</button>
        {message && <p role="status" className="mt-3 text-sm text-yellow-300">{message}</p>}
        <button onClick={() => setOpen(false)} className="mt-4 text-sm text-zinc-400">Close</button>
      </div>
    </div>}
  </>;
}

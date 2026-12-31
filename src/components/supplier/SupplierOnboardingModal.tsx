import Link from 'next/link';
import { useState } from 'react';

interface SupplierOnboardingModalProps {
  checklist: Array<{ id: string; label: string; complete: boolean }>;
  unreadMessages: number;
  onDismiss: () => void;
}

export default function SupplierOnboardingModal({
  checklist,
  unreadMessages,
  onDismiss,
}: SupplierOnboardingModalProps) {
  const [saving, setSaving] = useState(false);

  const acknowledge = async () => {
    setSaving(true);
    try {
      const response = await fetch('/api/supplier/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'acknowledge-onboarding' }),
      });
      if (response.ok) onDismiss();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/80 p-4">
      <div className="w-full max-w-2xl rounded-2xl border border-yellow-500/30 bg-zinc-950 p-6 shadow-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-yellow-400">Supplier onboarding</p>
        <h2 className="mt-2 text-2xl font-bold text-white">Complete your MIGISTUS review checklist</h2>
        <p className="mt-3 text-sm leading-relaxed text-zinc-300">
          Your application is private while staff reviews your business, fulfillment, and compliance
          information. A MIGISTUS staff conversation is waiting in your inbox so you can ask questions
          and provide requested documents.
        </p>
        <div className="mt-5 grid gap-2">
          {checklist.map((item) => (
            <div key={item.id} className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/60 p-3 text-sm">
              <span className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                item.complete ? 'bg-green-500 text-black' : 'bg-zinc-700 text-zinc-300'
              }`}>
                {item.complete ? '✓' : '•'}
              </span>
              <span className={item.complete ? 'text-zinc-400' : 'text-white'}>{item.label}</span>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href="/messages"
            className="rounded-lg bg-yellow-500 px-5 py-3 font-bold text-black hover:bg-yellow-400"
          >
            Open MIGISTUS Inbox{unreadMessages > 0 ? ` (${unreadMessages})` : ''}
          </Link>
          <Link href="/supplier-settings" className="rounded-lg border border-zinc-700 px-5 py-3 font-semibold text-white hover:bg-zinc-800">
            Complete Profile
          </Link>
          <button
            type="button"
            onClick={acknowledge}
            disabled={saving}
            className="rounded-lg px-4 py-3 text-sm text-zinc-400 hover:text-white"
          >
            {saving ? 'Saving...' : 'Keep reviewing and dismiss'}
          </button>
        </div>
      </div>
    </div>
  );
}

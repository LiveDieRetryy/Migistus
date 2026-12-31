import { useState } from 'react';

interface SupplierAgreementModalProps {
  termsVersion: string;
  onAccepted: () => void;
  onError: (message: string) => void;
}

const standards = [
  {
    title: 'Authenticity and compliance',
    text: 'You own or are authorized to sell every submitted product and will provide accurate safety, certification, warranty, sourcing, and regulatory information.',
  },
  {
    title: 'Capacity and fulfillment',
    text: 'You will honor approved MOQ, capacity, lead-time, tracking, shipping, and dispatch commitments and immediately escalate delays or supply issues.',
  },
  {
    title: 'Returns and quality',
    text: 'You will maintain disclosed quality standards, cooperate with returns/refunds, address defects, and avoid misleading product claims.',
  },
  {
    title: 'Payouts and commercial terms',
    text: 'You understand that supplier payouts follow the applicable product approval, delivered-order, refund, tax, and platform terms and may be adjusted for valid refunds or chargebacks. Once a guild launch settles, the final price and committed quantity are binding for supplier fulfillment.',
  },
  {
    title: 'Cancellation after launch settlement',
    text: 'Customer self-cancellation closes when a guild launch settles. You must not cancel committed supplier fulfillment; disputes require MIGISTUS staff review. Product defects, compliance concerns, non-fulfillment, or valid return requests remain subject to the platform refund process.',
  },
  {
    title: 'Automatic payout timing',
    text: 'Eligible supplier payout is released automatically 7 days after confirmed delivery, provided the order has no pending or approved refund, chargeback, compliance hold, or suspended account. Failed transfers are retried or moved to an exception queue; no routine staff approval is required.',
  },
  {
    title: 'Customer communication and privacy',
    text: 'You will respond professionally, never request passwords or payment credentials through chat, and protect customer information for only the purpose of fulfilling MIGISTUS orders.',
  },
  {
    title: 'Platform and review obligations',
    text: 'MIGISTUS may request documents, revisions, suspend visibility, or withhold products where information, safety, compliance, fulfillment, or customer experience standards are not met.',
  },
];

export default function SupplierAgreementModal({
  termsVersion,
  onAccepted,
  onError,
}: SupplierAgreementModalProps) {
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const acceptTerms = async () => {
    if (!accepted || submitting) return;
    setSubmitting(true);
    try {
      const response = await fetch('/api/supplier/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'accept-terms',
          accepted: true,
          termsVersion,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to accept Supplier Agreement');
      onAccepted();
    } catch (error) {
      onError(error instanceof Error ? error.message : 'Failed to accept Supplier Agreement');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-2xl border border-yellow-500/30 bg-zinc-950 shadow-2xl">
        <div className="border-b border-yellow-500/20 bg-gradient-to-r from-yellow-500/15 to-transparent p-6">
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-yellow-400">Required before product submission</p>
          <h2 className="mt-2 text-2xl font-bold text-white">MIGISTUS Supplier Agreement</h2>
          <p className="mt-2 text-sm text-zinc-400">Version {termsVersion}. Your acceptance is recorded for audit purposes.</p>
        </div>
        <div className="max-h-[58vh] space-y-4 overflow-y-auto p-6">
          {standards.map((standard, index) => (
            <section key={standard.title} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
              <h3 className="font-semibold text-yellow-300">{index + 1}. {standard.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">{standard.text}</p>
            </section>
          ))}
          <div className="rounded-xl border border-blue-500/20 bg-blue-500/10 p-4 text-sm text-blue-100">
            Contact MIGISTUS through your pinned staff inbox before accepting if any term is unclear.
            Acceptance does not waive rights or obligations under applicable law or written product-specific agreements.
          </div>
        </div>
        <div className="border-t border-zinc-800 p-6">
          <label className="flex items-start gap-3 text-sm text-zinc-200">
            <input
              type="checkbox"
              checked={accepted}
              onChange={(event) => setAccepted(event.target.checked)}
              className="mt-0.5 h-4 w-4 accent-yellow-500"
            />
            <span>I have read and agree to Supplier Agreement version {termsVersion} and confirm that I am authorized to accept it for this supplier business.</span>
          </label>
          <button
            type="button"
            onClick={acceptTerms}
            disabled={!accepted || submitting}
            className="mt-5 w-full rounded-lg bg-yellow-500 py-3 font-bold text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting ? 'Recording Acceptance...' : 'Accept Agreement & Unlock Product Submission'}
          </button>
        </div>
      </div>
    </div>
  );
}

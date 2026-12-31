import Head from 'next/head';
import Link from 'next/link';
import { CheckCircle2, Download, PackageCheck, Palette, Truck, Users } from 'lucide-react';

const sections = [
  {
    number: '01',
    title: 'Build your public supplier profile',
    icon: Users,
    intro: 'Customers see the identity behind the product before they vote.',
    steps: [
      'Add a clear logo, banner, short description, and support contact.',
      'Confirm your business address, operating regions, and warehouse details.',
      'Review warranty, returns, shipping, and communication expectations.',
      'Keep claims factual and do not expose banking or private customer information.',
    ],
  },
  {
    number: '02',
    title: 'Create a product submission',
    icon: PackageCheck,
    intro: 'From the supplier dashboard, select Add Product For Review.',
    steps: [
      'Use original, high-resolution product photography with a clean primary image.',
      'Write a complete description, key features, specifications, and FAQs.',
      'Enter proposed retail price, wholesale economics, MOQ, capacity, and lead time.',
      'Provide accurate warranty, shipping, return-policy, and compliance information.',
    ],
  },
  {
    number: '03',
    title: 'Configure product colors',
    icon: Palette,
    intro: 'Color demand is measured during the Voting stage.',
    steps: [
      'Add only colors you can source or manufacture consistently.',
      'Choose one winning color or allow multiple qualifying colors.',
      'For multiple colors, set the maximum number your operation can support.',
      'Remember: MIGISTUS stores the community color result when Voting closes.',
    ],
  },
  {
    number: '04',
    title: 'Submit and respond to review',
    icon: CheckCircle2,
    intro: 'New supplier products remain private until approved by MIGISTUS staff.',
    steps: [
      'Submit the product and monitor its status from your dashboard.',
      'Read reviewer notes in the dashboard or supplier inbox.',
      'Correct requested revisions and resubmit; do not create duplicate products.',
      'Once added to Voting, the community—not the supplier—controls demand.',
    ],
  },
  {
    number: '05',
    title: 'Deliver when the community commits',
    icon: Truck,
    intro: 'Produce and fulfill only according to the approved demand and commercial terms.',
    steps: [
      'Monitor weighted votes, color demand, pledges, and projected revenue.',
      'Use the fulfillment queue to update processing, shipped, and delivered states.',
      'Add tracking numbers promptly and keep customers informed through Messages.',
      'Eligible supplier payout is released automatically 7 days after confirmed delivery when no refund, chargeback, compliance hold, or account suspension is active.',
      'Escalate delays or product changes to MIGISTUS staff before contacting customers broadly.',
    ],
  },
];

export default function SupplierGuidePage() {
  return (
    <>
      <Head>
        <title>Supplier Launch Guide - MIGISTUS</title>
        <meta name="description" content="How approved MIGISTUS suppliers submit products and fulfill community demand." />
      </Head>
      <main className="min-h-screen bg-[#f5f0e5] text-zinc-900">
        <div className="print:hidden bg-zinc-950 text-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
            <Link href="/supplier-dashboard" className="font-semibold text-yellow-400 hover:text-yellow-300">
              ← Supplier Dashboard
            </Link>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 rounded-lg bg-yellow-500 px-4 py-2 font-bold text-black hover:bg-yellow-400"
            >
              <Download className="h-4 w-4" />
              Save as PDF
            </button>
          </div>
        </div>

        <article className="mx-auto max-w-5xl px-6 py-12 md:py-16 print:max-w-none print:px-10 print:py-8">
          <header className="relative overflow-hidden rounded-3xl bg-zinc-950 px-7 py-12 text-white md:px-14 md:py-16 print:rounded-none">
            <div className="absolute -right-20 -top-20 h-72 w-72 rounded-full border-[44px] border-yellow-500/15" />
            <p className="text-sm font-bold uppercase tracking-[0.35em] text-yellow-400">MIGISTUS Supplier Network</p>
            <h1 className="mt-5 max-w-3xl text-4xl font-black leading-tight md:text-6xl">From approval to your first community-backed product</h1>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-zinc-300">
              A practical guide to product quality, transparent pricing, color voting, review,
              launch analytics, and reliable fulfillment.
            </p>
          </header>

          <section className="grid gap-5 py-10 md:grid-cols-3 print:grid-cols-3">
            {[
              ['1', 'Submit accurately'],
              ['2', 'Let the community vote'],
              ['3', 'Fulfill your commitment'],
            ].map(([number, label]) => (
              <div key={number} className="rounded-xl border border-zinc-300 bg-white p-5">
                <div className="text-3xl font-black text-yellow-600">{number}</div>
                <div className="mt-2 font-bold">{label}</div>
              </div>
            ))}
          </section>

          <div className="space-y-8">
            {sections.map(({ number, title, icon: Icon, intro, steps }) => (
              <section key={number} className="break-inside-avoid rounded-2xl border border-zinc-300 bg-white p-6 shadow-sm md:p-8">
                <div className="flex items-start gap-5">
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-zinc-950 text-yellow-400">
                    <Icon className="h-7 w-7" />
                  </div>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.25em] text-yellow-700">Step {number}</p>
                    <h2 className="mt-1 text-2xl font-black">{title}</h2>
                    <p className="mt-2 text-zinc-600">{intro}</p>
                  </div>
                </div>
                <ol className="mt-6 space-y-3 border-t border-zinc-200 pt-5">
                  {steps.map((step, index) => (
                    <li key={step} className="flex gap-3 text-zinc-700">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-yellow-500 text-xs font-black text-black">{index + 1}</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </div>

          <footer className="mt-10 break-inside-avoid rounded-2xl bg-yellow-500 p-8 text-black">
            <h2 className="text-2xl font-black">Need help?</h2>
            <p className="mt-2 max-w-3xl">
              Use Messages in your supplier portal to contact MIGISTUS staff. Include the product
              name or application reference, but never send passwords, private payment details, or
              sensitive customer information.
            </p>
          </footer>
        </article>
      </main>
      <style jsx global>{`
        @media print {
          @page { size: A4; margin: 10mm; }
          body { background: white !important; }
          a { text-decoration: none; }
        }
      `}</style>
    </>
  );
}

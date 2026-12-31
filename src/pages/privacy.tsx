import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import MainNavbar from '@/components/nav/MainNavbar';

const sections = [
  ['1. Who this policy covers', 'This Privacy Policy explains how MIGISTUS handles personal information when people visit the site, create customer or supplier accounts, vote, pledge, purchase, communicate, upload documents, or use administrative tools. MIGISTUS is the service operator for the purposes of this policy; the finalized legal entity name and registered address must be supplied before formal legal publication.'],
  ['2. Information supplied by you', 'Depending on your use, MIGISTUS may collect name, username, email, password hash, date of birth or age confirmation, phone, country and address, profile details, avatar, supplier business information, warehouse and fulfillment details, product content, uploaded documents, messages, reviews, reports, settings, marketing preferences, and transaction instructions.'],
  ['3. Transaction and commerce data', 'MIGISTUS may process order identifiers, items, quantity, pledged and final price, wallet balance and transaction history, escrow status, refunds, payout records, shipping address, tracking number, and payment processor references. Full card details are handled by the payment processor and should not be stored in MIGISTUS application logs.'],
  ['4. Technical and security information', 'The service may collect IP address, browser/device information, session identifier, timestamps, referral and page activity, search and funnel events, security events, error telemetry, feature-use metrics, cookie/local-storage data, and moderation records. These records help operate, secure, debug, and improve the service.'],
  ['5. Why information is used', 'Information is used to create and secure accounts, verify email, prevent fraud and abuse, provide voting and group-buying functionality, process orders and payments, calculate final guild pricing and refunds, fulfill delivery, manage supplier review and payouts, provide support, send requested notifications, comply with legal obligations, and improve the platform.'],
  ['6. Legal bases where applicable', 'Depending on location, processing may rely on performance of a contract, consent, legitimate operational/security interests, legal obligations, or another basis permitted by applicable privacy law. Where consent is required for optional marketing, processing should stop when consent is withdrawn. Consent is not required to receive essential transaction, security, or service messages.'],
  ['7. Sharing and processors', 'Information may be shared with independent suppliers for fulfillment of their products, payment processors, hosting/database and email providers, security/analytics vendors, support tools, professional advisers, carriers, and government authorities where legally required. Suppliers and processors receive only information reasonably needed for the relevant function and are expected to handle it securely. MIGISTUS does not sell plaintext passwords or full payment credentials.'],
  ['8. Public content and supplier information', 'Profile names, approved supplier pages, public reviews, product content, social activity, and information selected for public display may be visible to other users or search engines. Do not submit private information in public fields, product reviews, or messages. Supplier documents and private account records are intended for authorized review rather than public display.'],
  ['9. Cookies, local storage, and analytics', 'MIGISTUS uses cookies and browser storage for login sessions, security, preferences, checkout recovery, and application functionality. Analytics and error monitoring may use technical identifiers to understand performance and reliability. Users may control some browser storage, but disabling required cookies can break authentication or checkout. Optional analytics or advertising consent controls should be added where applicable law requires them.'],
  ['10. Marketing choices', 'Users may choose whether to receive optional marketing. Transactional, security, verification, support, order, and legally required messages are separate from marketing and may still be sent. Unsubscribe controls should be followed for optional email, and account settings may control notification frequency and channels.'],
  ['11. Retention', 'Records are retained for as long as reasonably needed to provide the service, complete transactions, prevent fraud, resolve disputes, maintain supplier and payment audit trails, and satisfy tax, accounting, security, or legal requirements. Different categories require different retention periods; old or unnecessary data should be deleted, aggregated, or de-identified when no longer needed.'],
  ['12. Security', 'MIGISTUS uses access controls, password hashing, secure session handling, request throttling, private document handling, authorization checks, and secure HTTP transport. No system is perfectly secure. Users should use strong unique passwords, protect their email, and contact support promptly if they suspect unauthorized account activity.'],
  ['13. Your rights and choices', 'Depending on applicable law, you may request access, correction, deletion, restriction, objection, portability, or withdrawal of consent. Some information must be retained for orders, fraud prevention, tax/accounting, or dispute obligations. Requests can be submitted through support and may require identity verification to protect the account.'],
  ['14. Children', 'MIGISTUS is intended for users who meet the registration age requirement. Accounts and purchases by children must comply with applicable law and any shown guardian or consent requirements. If a parent or guardian believes a child submitted personal data improperly, contact support for review.'],
  ['15. International transfers', 'Service providers and suppliers may operate in different locations. When data crosses borders, MIGISTUS intends to use appropriate contractual, security, and legal safeguards where required. Specific transfer mechanisms and jurisdictions must be confirmed in the final legal version for the company entity and vendors used.'],
  ['16. Third-party links and integrations', 'Third-party websites, carriers, payment providers, and supplier services have their own privacy policies. MIGISTUS is not responsible for their independent practices, although integrations should be selected and reviewed for appropriate security and privacy obligations.'],
  ['17. Data incidents and enforcement', 'Suspected security incidents should be investigated, contained, and evaluated for notice obligations under applicable law. MIGISTUS may use records to investigate abuse, enforce agreements, protect users, and cooperate with legitimate authorities. We do not promise that monitoring is continuous or that every incident can be prevented.'],
  ['18. Changes to this policy', 'This policy may change as the service, vendors, or legal obligations evolve. A new effective date will be shown. Material changes may require renewed consent for optional processing or a fresh acceptance record where required by law.'],
  ['19. Contact and legal entity', 'Privacy questions and rights requests can be sent through the Contact page or to support@migistus.com. Before formal launch reliance, qualified counsel should insert the correct legal entity name, physical address, controller/business identity, data-protection contact, jurisdiction-specific rights, retention schedule, and vendor/transfer details.'],
];

export default function PrivacyPage() {
  const router = useRouter();
  return (
    <>
      <Head>
        <title>Privacy Policy - MIGISTUS</title>
        <meta name="description" content="MIGISTUS privacy policy for accounts, group buying, payments, wallets, supplier documents, messaging, security, retention, and user rights." />
      </Head>
      <MainNavbar />
      <main className="min-h-screen bg-zinc-950 px-6 py-16 text-white">
        <div className="mx-auto max-w-4xl">
          <button
            type="button"
            onClick={() => window.history.length > 1 ? router.back() : router.push('/')}
            className="mb-6 rounded-lg border border-zinc-700 px-4 py-2 text-sm text-zinc-300 hover:border-yellow-500/40 hover:text-yellow-300"
          >
            ← Back
          </button>
          <p className="text-sm font-bold uppercase tracking-[.25em] text-yellow-500">MIGISTUS Privacy</p>
          <h1 className="mt-3 text-4xl font-bold text-yellow-400">Privacy Policy</h1>
          <p className="mt-2 text-sm text-zinc-500">Last updated: December 30, 2026</p>
          <div className="mt-6 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4 text-sm text-yellow-100">
            This policy reflects the platform’s current data flows. The final legal entity, contact address, jurisdiction-specific rights, retention periods, and vendor transfer details should be reviewed and completed by qualified privacy counsel.
          </div>
          <div className="mt-10 space-y-6">
            {sections.map(([title, text]) => (
              <section key={title} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6">
                <h2 className="text-xl font-bold text-yellow-300">{title}</h2>
                <p className="mt-3 leading-relaxed text-zinc-300">{text}</p>
              </section>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-4 text-sm">
            <Link href="/terms" className="text-yellow-400 hover:text-yellow-300">Terms of Service</Link>
            <Link href="/contact" className="text-yellow-400 hover:text-yellow-300">Privacy / Support Request</Link>
          </div>
        </div>
      </main>
    </>
  );
}

import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';
import MainNavbar from '@/components/nav/MainNavbar';

const sections = [
  ['1. Scope and acceptance', 'These Terms of Service govern access to MIGISTUS, including the website, accounts, voting, guild buying, pledges, purchases, wallets, messaging, supplier tools, and related services. By creating an account or using the service, you agree to these Terms and the Privacy Policy. If you do not agree, do not use the service. Additional product, supplier, promotional, or payment terms may apply where displayed and form part of the transaction terms.'],
  ['2. Eligibility and accounts', 'You must be legally able to enter a binding agreement and meet any age, residency, verification, or jurisdictional requirements shown during registration. Provide accurate information, maintain the confidentiality of your credentials, and promptly notify MIGISTUS of suspected unauthorized access. You are responsible for activity through your account except to the extent caused by our failure to use reasonable safeguards.'],
  ['3. Marketplace role', 'MIGISTUS operates a community-driven marketplace and review platform. Products may be offered by MIGISTUS or independent suppliers. Product ownership, seller identity, price, delivery region, warranty, and return details should be reviewed before purchase. A supplier’s public profile or verification status does not replace the written product terms shown for an order.'],
  ['4. Voting, interest, and pledges', 'A vote expresses interest and does not itself create an order or payment obligation. A pledge, reserved purchase, or checkout commitment is governed by the information shown when you confirm it. MIGISTUS may apply fair-use controls, voting limits, fraud detection, or administrative review where needed to protect launch integrity.'],
  ['5. Guild pricing and escrow', 'A checkout may charge the pledge price displayed at that time. MIGISTUS holds the eligible amount in a reserved escrow state until the applicable guild launch closes and the final supplier pricing tier is fixed. If the final price is lower, the difference is credited automatically to the customer wallet. A lower final price does not automatically reduce any unrelated taxes or separately disclosed fees. A customer will not be charged a higher price after confirmation unless a new, clearly disclosed transaction is separately accepted.'],
  ['6. Payments, wallet funds, and taxes', 'Available payment methods and wallet functionality are shown during checkout. Payments are subject to authorization, fraud review, processor rules, and available funds. You are responsible for valid payment instructions and applicable taxes unless the transaction states otherwise. Wallet credits are account credits, are not interest-bearing, and are not cash substitutes except where required by law. MIGISTUS may restrict transfers or withdrawals to prevent fraud or comply with legal obligations.'],
  ['7. Cancellation cutoff', 'A customer may cancel an unsettled guild order where the applicable launch remains open and the order is eligible for cancellation. Once the launch is settled, final pricing is fixed, inventory and supplier commitments may be in place, and ordinary customer cancellation closes. At that point, a request must be reviewed by MIGISTUS staff as a refund or exception request. Shipped and delivered orders follow the product return policy, not cancellation.'],
  ['8. Refund and exception review', 'MIGISTUS may approve a refund or reversal for duplicate payment, merchant or supplier error, non-fulfillment, fraud, safety or compliance failure, or another right available under applicable law. Approved refunds are returned to the original payment method or MIGISTUS wallet as reasonably appropriate. Banks and payment processors control their own posting times. Statutory consumer rights are not waived by these Terms.'],
  ['9. Shipping, delivery, and returns', 'Dates shown for voting, production, launch, shipping, and delivery are estimates unless expressly guaranteed. Product-specific shipping regions, costs, restrictions, warranties, and return terms control where more specific than general marketplace guidance. Risk of loss passes as required by applicable law and the carrier/delivery record. Inspect deliveries and report damage, missing items, or defects promptly.'],
  ['10. Supplier obligations', 'Suppliers must provide accurate business, product, pricing, capacity, lead-time, shipping, warranty, return, compliance, and authenticity information. A supplier must not publish prohibited, counterfeit, unsafe, deceptive, or unauthorized products. Once a launch settles, the supplier must honor the approved final terms and committed quantity except where MIGISTUS authorizes an exception for a genuine operational or compliance issue.'],
  ['11. Reviews, messages, and user content', 'You retain ownership of content you submit, but grant MIGISTUS a non-exclusive license to host, display, reproduce, and moderate it as needed to operate and promote the service, consistent with the Privacy Policy. Do not post unlawful, abusive, deceptive, infringing, unsafe, or confidential content. MIGISTUS may remove content and restrict accounts to protect users, suppliers, or the platform.'],
  ['12. Prohibited conduct', 'Do not manipulate votes or demand, create fake accounts, scrape or overload private systems, bypass controls, probe security, impersonate others, resell unauthorized access, interfere with another person’s transaction, or use MIGISTUS to violate law. Automated access must be explicitly authorized. MIGISTUS may rate-limit, suspend, or terminate access for abuse.'],
  ['13. Intellectual property', 'MIGISTUS branding, interface, software, and non-user content are owned by or licensed to MIGISTUS and may not be copied or used except as authorized. Third-party product names and marks belong to their respective owners. Rights in user- or supplier-submitted content remain subject to the licenses and permissions required to operate the marketplace.'],
  ['14. Service availability and changes', 'MIGISTUS may maintain, modify, test, or suspend features for security, performance, legal, or operational reasons. We do not guarantee uninterrupted availability or that every product, launch, message, or feature will remain available. We may set reasonable account, transaction, upload, or usage limits.'],
  ['15. Disclaimers and liability', 'To the maximum extent permitted by law, the service is provided “as is” and “as available.” MIGISTUS disclaims warranties not expressly stated, including implied warranties of merchantability, fitness, and non-infringement, except where they cannot legally be excluded. Nothing in these Terms excludes liability that cannot lawfully be excluded. To the extent permitted by law, MIGISTUS is not responsible for indirect, incidental, special, consequential, or punitive damages, or lost profits, arising from use of the service. Any liability cap or exclusion must be interpreted consistently with non-waivable consumer rights and applicable law.'],
  ['16. Indemnity', 'To the extent permitted by law, suppliers and business users are responsible for third-party claims arising from unlawful products, inaccurate listing claims, infringement, breach of supplier obligations, or their misuse of the service. This section does not require a consumer to indemnify MIGISTUS to the extent prohibited by applicable law.'],
  ['17. Suspension and termination', 'MIGISTUS may limit, suspend, or terminate access where reasonably necessary for fraud prevention, security, legal compliance, nonpayment, abuse, safety, repeated policy violations, or material breach. Where practical, affected users will receive notice and an opportunity to contact support, but immediate action may be taken for serious risk. Termination does not erase accrued payment, refund, confidentiality, or legal obligations.'],
  ['18. Governing law and disputes', 'The governing law, venue, arbitration requirements, and any consumer dispute procedure must be established in the commercial entity’s finalized legal version of these Terms. Until counsel supplies those details, no particular jurisdiction or mandatory arbitration forum is represented as agreed. Users retain non-waivable rights under the law applicable to them.'],
  ['19. Changes to these Terms', 'MIGISTUS may update these Terms for product changes, security, business practices, or law. A revised version will show an effective date and may require renewed acceptance for material supplier or transaction changes. If continued use is used as acceptance, it applies only where legally permitted and does not override required consent.'],
  ['20. Contact', 'Questions, policy requests, cancellation exceptions, and legal notices may be sent through the contact or support channels identified on the Contact page. This draft uses support@migistus.com as the operational support address; the company legal name and physical notice address must be added by qualified counsel before formal production reliance.'],
];

export default function TermsPage() {
  const router = useRouter();
  return (
    <>
      <Head>
        <title>Terms of Service - MIGISTUS</title>
        <meta name="description" content="MIGISTUS marketplace terms covering accounts, guild voting, pledges, escrow pricing, cancellation, payments, suppliers, returns, privacy, and dispute rights." />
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
          <p className="text-sm font-bold uppercase tracking-[.25em] text-yellow-500">MIGISTUS Marketplace</p>
          <h1 className="mt-3 text-4xl font-bold text-yellow-400">Terms of Service</h1>
          <p className="mt-2 text-sm text-zinc-500">Last updated: December 30, 2026</p>
          <div className="mt-6 rounded-xl border border-yellow-500/20 bg-yellow-500/5 p-4 text-sm text-yellow-100">
            Important: These comprehensive operational terms are designed for the platform, but legal entity, address, governing-law, and dispute provisions require review by qualified counsel before they are treated as final legal terms.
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
            <Link href="/privacy" className="text-yellow-400 hover:text-yellow-300">Privacy Policy</Link>
            <Link href="/contact" className="text-yellow-400 hover:text-yellow-300">Contact Support</Link>
          </div>
        </div>
      </main>
    </>
  );
}

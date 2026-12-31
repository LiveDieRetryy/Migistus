import { ChangeEvent, FormEvent, ReactNode, useState } from 'react';
import Head from 'next/head';
import Link from 'next/link';
import { useRouter } from 'next/router';

const initialForm = {
  companyName: '',
  contactPerson: '',
  contactTitle: '',
  email: '',
  phone: '',
  website: '',
  businessType: '',
  registrationNumber: '',
  taxId: '',
  yearsInBusiness: '',
  addressLine1: '',
  addressLine2: '',
  city: '',
  state: '',
  postalCode: '',
  country: '',
  warehouseName: '',
  warehouseAddress: '',
  warehouseCity: '',
  warehouseState: '',
  warehousePostalCode: '',
  warehouseCountry: '',
  fulfillmentModel: '',
  monthlyCapacity: '',
  averageDispatchDays: '',
  shippingRegions: '',
  shippingCarriers: '',
  expectedVolume: '',
  productCategories: '',
  productExamples: '',
  minimumOrderQuantity: '',
  leadTimeDays: '',
  priceRange: '',
  businessDescription: '',
  fulfillmentProofUrl: '',
  registrationProofUrl: '',
  insuranceProofUrl: '',
  certificationUrls: '',
  complianceNotes: '',
  termsAccepted: false,
  password: '',
  confirmPassword: '',
};

const inputClass = 'w-full rounded-lg border border-zinc-600 bg-zinc-950 px-3 py-2.5 text-white outline-none transition placeholder:text-zinc-500 focus:border-yellow-400 focus:ring-2 focus:ring-yellow-400/20';

function Field({
  label,
  required,
  children,
  hint,
  className = '',
}: {
  label: string;
  required?: boolean;
  children: ReactNode;
  hint?: string;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-2 block text-sm font-medium text-zinc-200">
        {label}{required ? ' *' : ''}
      </span>
      {children}
      {hint && <span className="mt-1.5 block text-xs leading-relaxed text-zinc-500">{hint}</span>}
    </label>
  );
}

function Section({ title, description, children }: {
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="rounded-xl border border-zinc-700 bg-black/20 p-5 md:p-6">
      <legend className="px-2 text-lg font-semibold text-yellow-400">{title}</legend>
      <p className="-mt-1 mb-5 text-sm text-zinc-400">{description}</p>
      <div className="grid gap-5 md:grid-cols-2">{children}</div>
    </fieldset>
  );
}

export default function SupplierRegistrationPage() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = event.target;
    setForm((current) => ({
      ...current,
      [name]: type === 'checkbox' ? (event.target as HTMLInputElement).checked : value,
    }));
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/auth/supplier-registration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          certificationUrls: form.certificationUrls
            .split(/\n|,/)
            .map((url) => url.trim())
            .filter(Boolean),
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        setError(data.error || 'Registration failed. Please review the application and try again.');
        return;
      }
      await router.push({
        pathname: '/verify-email-reminder',
        query: {
          email: data.email || form.email,
          username: form.companyName,
          supplier: '1',
          sent: '1',
        },
      });
      setForm(initialForm);
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const input = (name: keyof typeof initialForm, type = 'text', placeholder = '') => (
    <input
      name={name}
      type={type}
      value={String(form[name])}
      onChange={handleChange}
      className={inputClass}
      placeholder={placeholder}
      required={['companyName', 'contactPerson', 'email', 'phone', 'businessType', 'yearsInBusiness', 'addressLine1', 'city', 'postalCode', 'country', 'warehouseAddress', 'warehouseCity', 'warehouseCountry', 'fulfillmentModel', 'monthlyCapacity', 'averageDispatchDays', 'expectedVolume', 'productCategories', 'productExamples', 'businessDescription', 'fulfillmentProofUrl'].includes(name)}
      autoComplete={({
        companyName: 'organization',
        contactPerson: 'name',
        email: 'email',
        phone: 'tel',
        website: 'url',
        addressLine1: 'street-address',
        city: 'address-level2',
        state: 'address-level1',
        postalCode: 'postal-code',
        country: 'country-name',
      } as Record<string, string>)[name]}
    />
  );

  return (
    <>
      <Head>
        <title>Supplier Application - MIGISTUS</title>
        <meta name="description" content="Apply to become a verified MIGISTUS supplier." />
      </Head>
      <main className="min-h-screen bg-[radial-gradient(circle_at_top,#27272a_0,#09090b_55%)] px-4 py-10 text-white">
        <div className="mx-auto max-w-5xl">
          <header className="mx-auto mb-9 max-w-3xl text-center">
            <p className="mb-2 text-sm font-semibold uppercase tracking-[0.25em] text-yellow-500">Supplier Verification</p>
            <h1 className="text-4xl font-bold text-white md:text-5xl">Build your supplier application</h1>
            <p className="mt-4 text-zinc-400">
              MIGISTUS reviews product fit, fulfillment capability, business legitimacy, and operational
              transparency before approving new suppliers. Fields marked * are required.
            </p>
          </header>

          <form autoComplete="on" onSubmit={handleSubmit} className="space-y-6 rounded-2xl border border-yellow-500/20 bg-zinc-900/80 p-5 shadow-2xl backdrop-blur md:p-8">
            {error && <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-200">{error}</div>}

            <Section title="1. Business identity" description="Tell us who owns and operates the product supply.">
              <Field label="Legal company name" required>{input('companyName', 'text', 'Example Manufacturing LLC')}</Field>
              <Field label="Primary contact" required>{input('contactPerson', 'text', 'Full name')}</Field>
              <Field label="Contact title">{input('contactTitle', 'text', 'Operations Director')}</Field>
              <Field label="Business type" required>
                <select name="businessType" value={form.businessType} onChange={handleChange} required className={inputClass}>
                  <option value="">Select business type</option>
                  <option value="manufacturer">Manufacturer</option>
                  <option value="brand-owner">Brand owner</option>
                  <option value="authorized-distributor">Authorized distributor</option>
                  <option value="wholesaler">Wholesaler</option>
                  <option value="other">Other</option>
                </select>
              </Field>
              <Field label="Business email" required>{input('email', 'email', 'contact@company.com')}</Field>
              <Field label="Phone" required>{input('phone', 'tel', '+1 555 0123')}</Field>
              <Field label="Create password" required hint="At least 10 characters. Use at least two types, such as letters and numbers.">
                <input name="password" type="password" minLength={10} value={form.password} onChange={handleChange} required autoComplete="new-password" className={inputClass} />
              </Field>
              <Field label="Confirm password" required>
                <input name="confirmPassword" type="password" minLength={10} value={form.confirmPassword} onChange={handleChange} required autoComplete="new-password" className={inputClass} />
              </Field>
              <Field label="Company website">{input('website', 'url', 'https://company.com')}</Field>
              <Field label="Years in business" required>
                <select name="yearsInBusiness" value={form.yearsInBusiness} onChange={handleChange} required className={inputClass}>
                  <option value="">Select range</option>
                  <option value="less-than-1">Less than 1 year</option>
                  <option value="1-3">1–3 years</option>
                  <option value="3-5">3–5 years</option>
                  <option value="5-10">5–10 years</option>
                  <option value="more-than-10">More than 10 years</option>
                </select>
              </Field>
              <Field label="Business registration number" hint="Registration, EIN, VAT, or equivalent business identifier.">{input('registrationNumber', 'text', 'Registration number')}</Field>
              <Field label="Tax ID" hint="Provide the identifier used for business tax documentation.">{input('taxId', 'text', 'Tax identifier')}</Field>
            </Section>

            <Section title="2. Business address" description="Use the registered or principal business address.">
              <Field label="Address line 1" required className="md:col-span-2">{input('addressLine1', 'text', 'Street address')}</Field>
              <Field label="Address line 2" className="md:col-span-2">{input('addressLine2', 'text', 'Suite, floor, or unit')}</Field>
              <Field label="City" required>{input('city', 'text', 'City')}</Field>
              <Field label="State / province">{input('state', 'text', 'State or province')}</Field>
              <Field label="ZIP / postal code" required>{input('postalCode', 'text', 'Postal code')}</Field>
              <Field label="Country" required>{input('country', 'text', 'Country')}</Field>
            </Section>

            <Section title="3. Warehouse & fulfillment" description="Explain where inventory is held and how customer orders will be shipped.">
              <Field label="Warehouse / facility name">{input('warehouseName', 'text', 'Primary fulfillment center')}</Field>
              <Field label="Fulfillment model" required>
                <select name="fulfillmentModel" value={form.fulfillmentModel} onChange={handleChange} required className={inputClass}>
                  <option value="">Select model</option>
                  <option value="in-house">In-house fulfillment</option>
                  <option value="3pl">Third-party logistics provider</option>
                  <option value="hybrid">Hybrid</option>
                  <option value="dropship">Approved dropship network</option>
                </select>
              </Field>
              <Field label="Warehouse address" required className="md:col-span-2">{input('warehouseAddress', 'text', 'Street address')}</Field>
              <Field label="Warehouse city" required>{input('warehouseCity', 'text', 'City')}</Field>
              <Field label="Warehouse state / province">{input('warehouseState', 'text', 'State or province')}</Field>
              <Field label="Warehouse postal code">{input('warehousePostalCode', 'text', 'Postal code')}</Field>
              <Field label="Warehouse country" required>{input('warehouseCountry', 'text', 'Country')}</Field>
              <Field label="Monthly unit capacity" required hint="Maximum units that can be processed in a typical month.">{input('monthlyCapacity', 'number', '1000')}</Field>
              <Field label="Average dispatch time (days)" required>{input('averageDispatchDays', 'number', '2')}</Field>
              <Field label="Shipping regions" hint="List countries or regions you can fulfill.">{input('shippingRegions', 'text', 'United States, Canada')}</Field>
              <Field label="Carriers used" hint="Include 3PL name if applicable.">{input('shippingCarriers', 'text', 'UPS, FedEx, DHL')}</Field>
            </Section>

            <Section title="4. Product readiness" description="Give reviewers a realistic first view of your catalog and commercial capabilities.">
              <Field label="Product categories" required className="md:col-span-2">{input('productCategories', 'text', 'Electronics, Home, Outdoor')}</Field>
              <Field label="Expected monthly volume" required>
                <select name="expectedVolume" value={form.expectedVolume} onChange={handleChange} required className={inputClass}>
                  <option value="">Select volume</option>
                  <option value="1-100">1–100 units</option>
                  <option value="101-1000">101–1,000 units</option>
                  <option value="1001-10000">1,001–10,000 units</option>
                  <option value="10000+">10,000+ units</option>
                </select>
              </Field>
              <Field label="Typical production lead time (days)">{input('leadTimeDays', 'number', '30')}</Field>
              <Field label="Minimum order quantity">{input('minimumOrderQuantity', 'number', '100')}</Field>
              <Field label="Typical wholesale price range">{input('priceRange', 'text', '$25–$150')}</Field>
              <Field label="Sample products" required className="md:col-span-2" hint="Include product names, SKUs, catalog links, or a short explanation of your first 1–3 proposed products.">
                <textarea name="productExamples" value={form.productExamples} onChange={handleChange} required rows={4} className={inputClass} placeholder="Product name, SKU, expected price, and catalog URL..." />
              </Field>
              <Field label="Business overview" required className="md:col-span-2">
                <textarea name="businessDescription" value={form.businessDescription} onChange={handleChange} required rows={5} className={inputClass} placeholder="Describe your company, manufacturing or sourcing process, quality controls, and why your products fit MIGISTUS..." />
              </Field>
            </Section>

            <Section title="5. Verification documents" description="Share view-only HTTPS links to documents. Do not include account passwords or private customer information.">
              <Field label="Proof of fulfillment" required className="md:col-span-2" hint="Required: warehouse photo, 3PL agreement, fulfillment report, or carrier/order evidence.">
                {input('fulfillmentProofUrl', 'url', 'https://...')}
              </Field>
              <Field label="Business registration document URL">{input('registrationProofUrl', 'url', 'https://...')}</Field>
              <Field label="Liability / product insurance URL">{input('insuranceProofUrl', 'url', 'https://...')}</Field>
              <Field label="Certification URLs" className="md:col-span-2" hint="One HTTPS URL per line for safety, quality, authenticity, or compliance certificates.">
                <textarea name="certificationUrls" value={form.certificationUrls} onChange={handleChange} rows={3} className={inputClass} placeholder="https://certificate-one...&#10;https://certificate-two..." />
              </Field>
              <Field label="Compliance notes" className="md:col-span-2">
                <textarea name="complianceNotes" value={form.complianceNotes} onChange={handleChange} rows={3} className={inputClass} placeholder="List relevant standards, recalls, restrictions, warranty terms, or other review notes." />
              </Field>
            </Section>

            <label className="flex items-start gap-3 rounded-lg border border-zinc-700 bg-black/20 p-4 text-sm text-zinc-300">
              <input
                name="termsAccepted"
                type="checkbox"
                checked={form.termsAccepted}
                onChange={handleChange}
                required
                className="mt-0.5 h-4 w-4 accent-yellow-500"
              />
              <span>
                I have read and agree to the <Link href="/terms" target="_blank" className="text-yellow-400 underline">MIGISTUS Terms of Service</Link> and <Link href="/privacy" target="_blank" className="text-yellow-400 underline">Privacy Policy</Link>.
                This application acknowledgement covers accurate information, document and identity
                review, supplier privacy and business-data processing, escrow launch rules, the
                cancellation cutoff after settlement, staff exception review, and the requirement to
                honor committed final pricing and fulfillment terms if approved. I confirm the
                business is authorized to sell and fulfill the submitted products. A separate Supplier
                Agreement must still be accepted after staff approval.
              </span>
            </label>

            <button type="submit" disabled={loading} className="w-full rounded-lg bg-yellow-500 py-3.5 font-bold text-black transition hover:bg-yellow-400 disabled:cursor-not-allowed disabled:opacity-60">
              {loading ? 'Submitting detailed application…' : 'Submit Supplier Application'}
            </button>
          </form>

          <footer className="mt-6 text-center text-sm text-zinc-400">
            Already approved? <Link href="/supplier-login" className="font-medium text-yellow-400 hover:text-yellow-300">Log in to the supplier portal</Link>
          </footer>
        </div>
      </main>
      <style jsx global>{`
        html { color-scheme: dark; }
        input:-webkit-autofill,
        input:-webkit-autofill:hover,
        input:-webkit-autofill:focus,
        textarea:-webkit-autofill,
        select:-webkit-autofill {
          -webkit-text-fill-color: #fff !important;
          -webkit-box-shadow: 0 0 0 1000px #09090b inset !important;
          transition: background-color 9999s ease-out;
          caret-color: #fff;
        }
      `}</style>
    </>
  );
}

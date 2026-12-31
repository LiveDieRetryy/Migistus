import Head from 'next/head';
import { SITE_URL, siteIdentity } from '@/lib/seo';

const title = 'MIGISTUS - Your Voice Shapes What We Launch';
const description =
  'Alone, you are just a buyer. Together, you are a guild. MIGISTUS lets members vote for products and join group buys, turning community demand into lower prices.';

export default function HomeSeo() {
  const structuredData = [
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: siteIdentity.name,
      alternateName: siteIdentity.alternateName,
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        url: siteIdentity.logo,
      },
      description: siteIdentity.description,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: siteIdentity.name,
      alternateName: siteIdentity.alternateName,
      description: siteIdentity.description,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: 'en-US',
    },
    {
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      '@id': `${SITE_URL}/#webpage`,
      url: SITE_URL,
      name: title,
      description,
      isPartOf: { '@id': `${SITE_URL}/#website` },
      about: { '@id': `${SITE_URL}/#organization` },
      primaryImageOfPage: { '@type': 'ImageObject', url: siteIdentity.logo },
      inLanguage: 'en-US',
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'MIGISTUS Home',
            item: SITE_URL,
          },
        ],
      },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: [
        {
          '@type': 'Question',
          name: 'What is MIGISTUS?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Alone, you are just a buyer. Together, you are a guild. MIGISTUS lets members vote for products and join group buys, turning community demand into lower prices.',
          },
        },
        {
          '@type': 'Question',
          name: 'How does the MIGISTUS product lifecycle work?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Members vote to choose which products launch. As more people join a group buy, their collective demand can unlock lower supplier prices. The launch opens when the required product and community conditions are met.',
          },
        },
        {
          '@type': 'Question',
          name: 'How is MIGISTUS different from a regular online store?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'A regular store chooses products and prices first. On MIGISTUS, the guild helps choose what launches, and stronger community demand can lead to lower group-buy prices.',
          },
        },
        {
          '@type': 'Question',
          name: 'Can suppliers submit products to MIGISTUS?',
          acceptedAnswer: {
            '@type': 'Answer',
            text: 'Verified suppliers can submit product proposals for MIGISTUS staff review. Suppliers provide product, pricing, capacity, lead-time, shipping, warranty, returns, compliance, and color-option details. Approved products can proceed into community voting.',
          },
        },
      ],
    },
  ];

  return (
    <Head>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta
        name="keywords"
        content="MIGISTUS, guild marketplace, group buying, collective buying power, demand-driven pricing, product voting, product pledges, community drops, shop together, supplier pricing tiers"
      />
      <meta name="author" content="MIGISTUS" />
      <meta name="publisher" content="MIGISTUS" />
      <meta name="application-name" content="MIGISTUS" />
      <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
      <meta name="googlebot" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />
      <meta name="theme-color" content="#09090b" />
      <meta name="format-detection" content="telephone=no" />

      <link rel="canonical" href={`${SITE_URL}/`} />
      <link rel="icon" href="/images/migistus_logo.png" />
      <link rel="apple-touch-icon" href="/images/migistus_logo.png" />
      <link rel="manifest" href="/manifest.webmanifest" />
      <link rel="alternate" href={`${SITE_URL}/`} hrefLang="en" />

      <meta property="og:locale" content="en_US" />
      <meta property="og:type" content="website" />
      <meta property="og:site_name" content={siteIdentity.name} />
      <meta property="og:title" content="MIGISTUS - The Guild Marketplace" />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={`${SITE_URL}/`} />
      <meta property="og:image" content={siteIdentity.logo} />
      <meta property="og:image:secure_url" content={siteIdentity.logo} />
      <meta property="og:image:type" content="image/png" />
      <meta property="og:image:alt" content="MIGISTUS crowned guild marketplace logo" />
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content="MIGISTUS - The Guild Marketplace" />
      <meta name="twitter:description" content="Alone, you are just a buyer. Together, you are a guild. Vote for products, join group buys, and turn community demand into lower prices." />
      <meta name="twitter:image" content={siteIdentity.logo} />
      <meta name="twitter:image:alt" content="MIGISTUS crowned guild marketplace logo" />

      {structuredData.map((data, index) => (
        <script
          key={index}
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }}
        />
      ))}
    </Head>
  );
}

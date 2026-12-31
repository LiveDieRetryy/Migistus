import { GetServerSideProps } from 'next';
import { SITE_URL } from '@/lib/seo';

const publicRoutes = [
  '/',
  '/about',
  '/suppliers',
  '/supplier-registration',
  '/voting',
  '/coming-soon',
  '/community-drops',
  '/live-drops',
  '/recently-completed',
  '/staff-picks',
  '/categories',
  '/community',
  '/privacy',
  '/terms',
  '/contact',
];

export const getServerSideProps: GetServerSideProps = async ({ res }) => {
  const now = new Date().toISOString();
  const urls = publicRoutes.map((route) => {
    const priority = route === '/' ? '1.0' : ['/voting', '/community-drops'].includes(route) ? '0.9' : '0.7';
    const changefreq = route === '/' || route === '/voting' ? 'daily' : 'weekly';
    return `<url><loc>${SITE_URL}${route}</loc><lastmod>${now}</lastmod><changefreq>${changefreq}</changefreq><priority>${priority}</priority></url>`;
  }).join('');

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.write(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  res.end();
  return { props: {} };
};

export default function Sitemap() {
  return null;
}

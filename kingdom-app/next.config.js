import path from 'node:path';

const backendUrl = process.env.KINGDOM_BACKEND_URL
  || process.env.NEXT_PUBLIC_APP_URL
  || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');
const publicAppUrl = process.env.NEXT_PUBLIC_PUBLIC_APP_URL
  || process.env.NEXT_PUBLIC_APP_URL
  || (process.env.NODE_ENV === 'production' ? 'https://www.migistus.com' : 'http://localhost:3000');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  poweredByHeader: false,
  env: {
    NEXT_PUBLIC_USE_SOCKETIO: 'false',
  },
  turbopack: {
    root: path.resolve(process.cwd(), '..'),
  },
  experimental: {
    externalDir: true,
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        pathname: '/**',
      },
    ],
  },
  async redirects() {
    return [
      {
        source: '/products/:path*',
        destination: `${publicAppUrl}/products/:path*`,
        permanent: false,
      },
      {
        source: '/messages/:path*',
        destination: `${publicAppUrl}/messages/:path*`,
        permanent: false,
      },
      {
        source: '/staff-picks',
        destination: `${publicAppUrl}/staff-picks`,
        permanent: false,
      },
      {
        source: '/account/:path*',
        destination: `${publicAppUrl}/account/:path*`,
        permanent: false,
      },
      {
        source: '/contact',
        destination: `${publicAppUrl}/contact`,
        permanent: false,
      },
    ];
  },
  async rewrites() {
    return [
      {
        source: '/staff/:role/moderation',
        destination: '/moderation',
      },
      {
        source: '/staff/:role/:path+',
        destination: '/kingdom/:path*',
      },
      {
        source: '/images/:path*',
        destination: `${backendUrl}/images/:path*`,
      },
      {
        source: '/uploads/:path*',
        destination: `${backendUrl}/uploads/:path*`,
      },
      {
        source: '/manifest.webmanifest',
        destination: `${backendUrl}/manifest.webmanifest`,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow, noarchive' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
        ],
      },
    ];
  },
};

export default nextConfig;

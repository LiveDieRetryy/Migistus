/** @type {import('next').NextConfig} */
import { withSentryConfig } from '@sentry/nextjs/config';

const kingdomUrl = process.env.KINGDOM_APP_URL || 'https://kingdom.migistus.com';

const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'placehold.co',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'example.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'pna58rlkbll5fash.public.blob.vercel-storage.com',
        port: '',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '*.public.blob.vercel-storage.com',
        port: '',
        pathname: '/**',
      },
    ],
  },
  turbopack: {
    root: process.cwd(),
  },
  webpack: (config, { isServer }) => {
    // Fix for onnxruntime-web
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
    }

    // Add rule for .wasm files
    config.module.rules.push({
      test: /\.wasm$/,
      type: 'asset/resource',
    });

    return config;
  },
  async redirects() {
    if (process.env.PUBLIC_KINGDOM_REDIRECT === 'false') return [];

    return [
      {
        source: '/kingdom/:path*',
        destination: `${kingdomUrl}/kingdom/:path*`,
        permanent: false,
      },
      {
        source: '/staff/:path*',
        destination: `${kingdomUrl}/staff/:path*`,
        permanent: false,
      },
      {
        source: '/moderation',
        destination: `${kingdomUrl}/moderation`,
        permanent: false,
      },
      {
        source: '/admin-login',
        destination: `${kingdomUrl}/admin-login`,
        permanent: false,
      },
      {
        source: '/admin-forgot-password',
        destination: `${kingdomUrl}/admin-forgot-password`,
        permanent: false,
      },
      {
        source: '/admin-first-login',
        destination: `${kingdomUrl}/admin-first-login`,
        permanent: false,
      },
      {
        source: '/admin-dashboard',
        destination: `${kingdomUrl}/kingdom`,
        permanent: false,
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
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(self)' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
        ],
      },
      {
        source: '/images/uploads/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Content-Security-Policy', value: "default-src 'none'; sandbox" },
        ],
      },
      {
        source: '/uploads/messages/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Content-Security-Policy', value: "default-src 'none'; sandbox" },
        ],
      },
    ];
  },
};

export default withSentryConfig(nextConfig, {
  org: process.env.SENTRY_ORG,
  project: process.env.SENTRY_PROJECT,
  authToken: process.env.SENTRY_AUTH_TOKEN,
  silent: !process.env.CI,
});
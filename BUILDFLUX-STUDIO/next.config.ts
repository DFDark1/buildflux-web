import path from 'node:path';
import type { NextConfig } from 'next';

const year = 'public, max-age=31536000, immutable';

const config: NextConfig = {
  // This project lives in a subfolder of a repository that has its own lockfile.
  turbopack: { root: path.resolve(import.meta.dirname) },
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  poweredByHeader: false,
  devIndicators: false,
  // Every page is static and small, so styles travel in the document instead of blocking on a request.
  experimental: { inlineCss: true },
  async redirects() {
    return [
      { source: '/work', destination: '/#work', permanent: false },
      { source: '/live/margin', destination: '/live/margin/index.html', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      { source: '/projects/:path*', headers: [{ key: 'Cache-Control', value: year }] },
      { source: '/video/:path*', headers: [{ key: 'Cache-Control', value: year }] },
    ];
  },
};

export default config;

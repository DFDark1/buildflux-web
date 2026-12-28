import path from 'node:path';
import type { NextConfig } from 'next';

/** For files with a hash in their name. */
const forever = 'public, max-age=31536000, immutable';
/**
 * For files that keep their name when they are replaced. After ten minutes a browser asks for a new
 * version, and shows the one it has in the meantime. So a change is there on the second visit at the latest.
 */
const soon = 'public, max-age=600, stale-while-revalidate=604800';

/**
 * The page may only load things from its own address: no trackers, fonts or scripts from elsewhere.
 * Whatever is added later (analytics, a form service) has to be allowed here on purpose.
 * Inline scripts are allowed because the pages are static and Next.js writes some into them.
 * 'wasm-unsafe-eval' allows WebAssembly, and only that: the decoder of VANTA's model is written in it.
 */
const policy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self' data:",
  "media-src 'self'",
  // blob: and data: are for the 3D loader of the MARGIN build
  "connect-src 'self' blob: data:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
].join('; ');

const config: NextConfig = {
  // This project lives in a subfolder of a repository that has its own lockfile.
  turbopack: { root: path.resolve(import.meta.dirname) },
  outputFileTracingRoot: path.resolve(import.meta.dirname),
  poweredByHeader: false,
  devIndicators: false,
  async redirects() {
    return [
      { source: '/work', destination: '/#work', permanent: false },
      { source: '/services', destination: '/#services', permanent: false },
      { source: '/live/margin', destination: '/live/margin/index.html', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: policy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
      ...['/projects/:path*', '/video/:path*', '/branding/:path*', '/live/margin/artwork/:path*'].map((source) => ({ source, headers: [{ key: 'Cache-Control', value: soon }] })),
      { source: '/live/margin/assets/:path*', headers: [{ key: 'Cache-Control', value: forever }] },
    ];
  },
};

export default config;

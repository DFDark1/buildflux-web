import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import type { ReactNode } from 'react';
import { Nav } from '@/components/Nav';
import { site } from '@/content/site';
import '@/styles/tokens.css';
import '@/styles/base.css';
import '@/styles/transitions.css';

const sans = localFont({
  src: '../fonts/bf-sans.woff2',
  variable: '--font-sans',
  weight: '400 700',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
  display: 'swap',
  adjustFontFallback: 'Arial',
});
/**
 * The rest of the Latin alphabets, for what visitors type: Dvořák, Øystein, Łucja. Browsers fetch
 * these only when such a character appears. The ranges are printed by creative/fonts/subset.py.
 */
const latin = localFont({
  src: '../fonts/bf-sans-latin.woff2',
  variable: '--font-latin',
  weight: '400 700',
  declarations: [
    { prop: 'font-stretch', value: '75% 125%' },
    { prop: 'unicode-range', value: 'U+A1-A2, U+A4-A8, U+AA-AC, U+AF-B4, U+B6, U+B8-C3, U+C5-C8, U+CA-D5, U+D8-DB, U+DD-DE, U+E3, U+E5-E6, U+EC, U+F0, U+F5, U+F7-F8, U+FD-FF, U+131, U+152-153, U+201A, U+201E, U+2039-203A, U+2122' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
});
const latin2 = localFont({
  src: '../fonts/bf-sans-latin2.woff2',
  variable: '--font-latin2',
  weight: '400 700',
  declarations: [
    { prop: 'font-stretch', value: '75% 125%' },
    { prop: 'unicode-range', value: 'U+100-130, U+132-137, U+139-148, U+14A-14D, U+150-151, U+154-17E, U+218-21B, U+1E9E' },
  ],
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
});
/** MARGIN's typeface. Only its own world uses it, so it is not preloaded. */
const gothic = localFont({
  src: '../fonts/special-gothic.woff2',
  variable: '--font-gothic',
  weight: '400 700',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
  display: 'swap',
  preload: false,
});

/** VANTA's typeface, for its own world only. */
const poppins = localFont({
  src: [
    { path: '../fonts/poppins-regular.woff2', weight: '400' },
    { path: '../fonts/poppins-medium.woff2', weight: '500' },
  ],
  variable: '--font-poppins',
  display: 'swap',
  preload: false,
});

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: site.title, template: `%s — ${site.name}` },
  description: site.description,
  applicationName: site.name,
  robots: site.published ? undefined : { index: false, follow: false },
};

export const viewport: Viewport = {
  themeColor: '#f1efea',
  colorScheme: 'light',
};

/**
 * Before anything paints: does this visitor want motion? And if a script cannot be loaded before
 * the site is alive (Nav says when), nothing will ever move, so show the version that stands still.
 */
const settings = `(function(d){d.dataset.motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'off':'on';addEventListener('error',function(e){if(e.target.tagName!=='SCRIPT'||'alive'in d.dataset)return;d.dataset.motion='off';var s=document.querySelector('[data-title-stage]');s&&s.dispatchEvent(new Event('finish'))},true)})(document.documentElement)`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html id="top" lang="en" className={[sans, latin, latin2, gothic, poppins].map((f) => f.variable).join(' ')} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: settings }} />
      </head>
      <body>
        <Nav />
        {children}
      </body>
    </html>
  );
}

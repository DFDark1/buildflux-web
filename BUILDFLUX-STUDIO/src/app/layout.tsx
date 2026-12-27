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
/** MARGIN's typeface. Only its own world uses it, so it is not preloaded. */
const gothic = localFont({
  src: '../fonts/special-gothic.woff2',
  variable: '--font-gothic',
  weight: '400 700',
  declarations: [{ prop: 'font-stretch', value: '75% 125%' }],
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

/** Before anything paints: does this visitor want motion? */
const settings = `(function(d){d.dataset.motion=matchMedia('(prefers-reduced-motion: reduce)').matches?'off':'on'})(document.documentElement)`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html id="top" lang="en" className={`${sans.variable} ${gothic.variable}`} suppressHydrationWarning>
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

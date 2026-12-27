import type { Metadata } from 'next';
import { Page } from '@/components/Page';
import { site } from '@/content/site';
import { Closing } from '@/sections/home/closing/Closing';
import { More } from '@/sections/home/more/More';
import { Process } from '@/sections/home/process/Process';
import { Reel } from '@/sections/home/reel/Reel';
import { Services } from '@/sections/home/services/Services';
import { Studio } from '@/sections/home/studio/Studio';
import { Title } from '@/sections/home/title/Title';
import { Worlds } from '@/sections/home/worlds/Worlds';

const share = { url: '/share/home.jpg', width: 1200, height: 630, alt: 'The word BUILDFLUX in heavy black letters. The curve of the B is a sculpture of steel and brass tubes.' };

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { type: 'website', siteName: site.name, title: site.title, description: site.description, url: '/', images: [share] },
  twitter: { card: 'summary_large_image', title: site.title, description: site.description, images: [share] },
};

export default function Home() {
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: site.name,
    description: site.description,
    email: site.email,
    ...(site.published && { url: site.url, logo: `${site.url}/branding/symbol.svg` }),
  };
  return (
    <Page>
      <main id="main">
        <Title />
        <Worlds />
        <More />
        <Reel />
        <Services />
        <Process />
        <Studio />
      </main>
      <Closing />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </Page>
  );
}

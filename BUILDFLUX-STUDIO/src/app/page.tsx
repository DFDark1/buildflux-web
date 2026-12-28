import type { Metadata } from 'next';
import { services } from '@/content/services';
import { site } from '@/content/site';
import { Closing } from '@/sections/home/closing/Closing';
import { Hero } from '@/sections/home/hero/Hero';
import { Process } from '@/sections/home/process/Process';
import { Questions } from '@/sections/home/questions/Questions';
import { Reel } from '@/sections/home/reel/Reel';
import { Services } from '@/sections/home/services/Services';
import { Studio } from '@/sections/home/studio/Studio';
import { Work } from '@/sections/home/work/Work';

const share = { url: '/share/home.jpg', width: 1200, height: 630, alt: 'BUILDFLUX in large letters, below it “We make products move.” and four pictures: a website, headphones, a keyboard taken apart and a 3D program.' };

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
    makesOffer: services.map((s) => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: s.title, description: s.text, ...(site.published && { url: `${site.url}/services/${s.slug}` }) } })),
    ...(site.published && { url: site.url, logo: `${site.url}/branding/symbol.svg` }),
  };
  return (
    <>
      <main id="main">
        <Hero />
        <Work />
        <Reel />
        <Services />
        <Process />
        <Studio />
        <Questions />
      </main>
      <Closing />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </>
  );
}

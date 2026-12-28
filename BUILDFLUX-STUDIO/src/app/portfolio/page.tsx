import type { Metadata } from 'next';
import { PORTFOLIO, portfolio } from '@/content/place';
import { site } from '@/content/site';
import { Closing } from '@/sections/home/closing/Closing';
import { Hero } from '@/sections/home/hero/Hero';
import { Process } from '@/sections/home/process/Process';
import { Questions } from '@/sections/home/questions/Questions';
import { Reel } from '@/sections/home/reel/Reel';
import { Services } from '@/sections/home/services/Services';
import { Work } from '@/sections/home/work/Work';

/** The website for marketplaces: the same work without an address (see content/place.ts). Search engines should show the website instead. */
export const metadata: Metadata = {
  title: portfolio.title,
  description: portfolio.description,
  robots: { index: false, follow: false },
  openGraph: { type: 'website', siteName: site.name, title: `${portfolio.title} — ${site.name}`, description: portfolio.description, url: PORTFOLIO.home, images: ['/share/home.jpg'] },
};

export default function Portfolio() {
  return (
    <>
      <main id="main">
        <Hero place={PORTFOLIO} />
        <Work place={PORTFOLIO} />
        <Reel />
        <Services place={PORTFOLIO} />
        <Process />
        <Questions />
      </main>
      <Closing place={PORTFOLIO} />
    </>
  );
}

import type { Metadata } from 'next';
import { Page } from '@/components/Page';
import { site } from '@/content/site';
import { Inquiry } from '@/sections/contact/Inquiry';
import { Closing } from '@/sections/home/closing/Closing';

const title = 'Start a project';
const description = 'Send BuildFlux a written brief for an interactive website, 3D product visualization, product animation or software demonstration. No calls needed.';

export const metadata: Metadata = {
  title,
  description,
  alternates: { canonical: '/contact' },
  openGraph: { type: 'website', siteName: site.name, title: `${title} — ${site.name}`, description, url: '/contact', images: ['/share/home.jpg'] },
};

export default function Contact() {
  return (
    <Page>
      <main id="main">
        <Inquiry />
      </main>
      <Closing invite={false} />
    </Page>
  );
}

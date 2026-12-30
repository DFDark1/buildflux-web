import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findProject } from '@/content/projects';
import { findService, services, type ServiceId } from '@/content/services';
import { site } from '@/content/site';
import { Closing } from '@/sections/home/closing/Closing';
import { Service } from '@/sections/service/Service';

export const dynamicParams = false;
export const generateStaticParams = () => services.map((s) => ({ slug: s.slug }));

/** the project whose picture is shown when the page is shared */
const SHARE: Record<ServiceId, string> = { websites: 'vanta', visualization: 'aurel', animation: 'vanta', digital: 'margin' };

export async function generateMetadata({ params }: PageProps<'/services/[slug]'>): Promise<Metadata> {
  const service = findService((await params).slug);
  if (!service) return {};
  const { title, description } = service.meta;
  const url = `/services/${service.slug}`;
  const project = findProject(SHARE[service.id])!;
  const images = [{ url: project.share!, width: 1200, height: 630, alt: `${project.name}. ${project.kind}` }];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: { type: 'website', siteName: site.name, title, description, url, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function ServicePage({ params }: PageProps<'/services/[slug]'>) {
  const service = findService((await params).slug);
  if (!service) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Service',
    name: service.title,
    description: service.meta.description,
    provider: { '@type': 'Organization', name: site.name, ...(site.published && { url: site.url }) },
  };
  return (
    <>
      <main id="main">
        <Service service={service} />
      </main>
      <Closing />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </>
  );
}

import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Page } from '@/components/Page';
import { findProject, nextProject, published } from '@/content/projects';
import { site } from '@/content/site';
import { Case } from '@/sections/case/Case';
import { Closing } from '@/sections/home/closing/Closing';

/** Only published projects exist. Everything else under /work is a 404. */
export const dynamicParams = false;
export const generateStaticParams = () => published.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<'/work/[slug]'>): Promise<Metadata> {
  const project = findProject((await params).slug);
  if (!project) return {};
  const { title, description } = project.meta;
  const images = project.share ? [{ url: project.share, width: 1200, height: 630, alt: project.hero!.wide.alt }] : undefined;
  return {
    title,
    description,
    alternates: { canonical: `/work/${project.slug}` },
    openGraph: { type: 'article', siteName: site.name, title, description, url: `/work/${project.slug}`, images },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

export default async function ProjectPage({ params }: PageProps<'/work/[slug]'>) {
  const project = findProject((await params).slug);
  if (!project) notFound();
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CreativeWork',
    name: project.name,
    headline: project.line,
    description: project.meta.description,
    creator: { '@type': 'Organization', name: site.name },
    dateCreated: String(project.year),
    keywords: project.scope.join(', '),
  };
  return (
    <Page>
      <main id="main">
        <Case project={project} next={nextProject(project.slug)} />
      </main>
      <Closing />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
    </Page>
  );
}

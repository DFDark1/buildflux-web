import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PORTFOLIO } from '@/content/place';
import { findProject, nextProject, published } from '@/content/projects';
import { site } from '@/content/site';
import { Case } from '@/sections/case/Case';
import { Closing } from '@/sections/home/closing/Closing';

export const dynamicParams = false;
export const generateStaticParams = () => published.map((p) => ({ slug: p.slug }));

export async function generateMetadata({ params }: PageProps<'/portfolio/[slug]'>): Promise<Metadata> {
  const project = findProject((await params).slug);
  if (!project) return {};
  const { title, description } = project.meta;
  return {
    title,
    description,
    robots: { index: false, follow: false },
    openGraph: { type: 'article', siteName: site.name, title, description, url: PORTFOLIO.project(project.slug), images: project.share ? [project.share] : undefined },
  };
}

export default async function PortfolioProject({ params }: PageProps<'/portfolio/[slug]'>) {
  const project = findProject((await params).slug);
  if (!project) notFound();
  return (
    <>
      <main id="main">
        <Case project={project} next={nextProject(project.slug)} place={PORTFOLIO} />
      </main>
      <Closing place={PORTFOLIO} />
    </>
  );
}

import type { Project } from '../types';
import { aurel } from './aurel';
import { margin } from './margin';
import { vanta } from './vanta';

/** Every project the studio has or expects, in order. */
export const projects: Project[] = [vanta, aurel, margin].sort((a, b) => a.order - b.order);

/** The ones the public can see. A project needs its status, a hero and a story to be one of them. */
export const published = projects.filter((p) => p.status === 'published' && p.hero && p.story?.length);

/** The project the opening of the home page is built around: its product is the curve of the B. */
export const featured = margin;
/** The rest. Each gets a scene of its own on the home page, in order. */
export const others = published.filter((p) => p !== featured);

export const findProject = (slug: string) => published.find((p) => p.slug === slug);

/** The project after this one, or none while there is only one. */
export function nextProject(slug: string): Project | undefined {
  if (published.length < 2) return undefined;
  const i = published.findIndex((p) => p.slug === slug);
  return published[(i + 1) % published.length];
}

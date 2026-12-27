import type { Project } from '../types';

/**
 * Waiting for its assets. The copy is from the brief and is not shown anywhere while the status is
 * 'awaiting assets': no page, no mention, no sitemap entry. See documentation/adding-a-project.md.
 */
export const vanta: Project = {
  slug: 'vanta',
  name: 'VANTA K75 HE',
  status: 'awaiting assets',
  order: 1,
  category: 'Interactive product experience',
  line: 'Eighty-two keys. One interactive experience.',
  summary: 'A magnetic keyboard explored through real-time 3D, mechanical motion and interactive product storytelling.',
  origin: 'Self-initiated concept',
  year: 2026,
  scope: ['Product photography', 'Exploded construction', 'Switch demonstration', 'Interactive customization', 'Landing page development'],
  world: { ground: '#121213', text: '#f1efea', accent: '#c8531c', scheme: 'dark' },
  meta: {
    title: 'VANTA K75 HE, a keyboard in real-time 3D',
    description: 'A self-initiated concept by BuildFlux: a magnetic keyboard explored through real-time 3D, mechanical motion and interactive product storytelling.',
  },
};

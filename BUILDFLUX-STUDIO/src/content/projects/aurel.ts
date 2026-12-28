import type { Project } from '../types';

/** Waiting for its assets, like VANTA. See documentation/adding-a-project.md. */
export const aurel: Project = {
  slug: 'aurel',
  name: 'AUREL H1',
  status: 'awaiting assets',
  order: 2,
  category: 'Luxury product visualization',
  line: 'Designed to be felt.',
  summary: 'A study in softness, precision and the physical character of premium audio equipment.',
  kind: 'Over-ear headphones',
  did: 'A study in softness, precision and the physical character of premium audio equipment.',
  origin: 'Self-initiated concept project',
  year: 2026,
  scope: ['Product rendering', 'Material development', 'Macro photography', 'Mechanical articulation', 'Commercial film'],
  world: { ground: '#ddd3c3', text: '#1b1713', accent: '#8d6a43', scheme: 'light' },
  meta: {
    title: 'AUREL H1, headphones you can almost feel',
    description: 'A self-initiated concept by BuildFlux: a study in softness, precision and the physical character of premium audio equipment.',
  },
};

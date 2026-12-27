import type { Project } from '../types';

export const margin: Project = {
  slug: 'margin',
  name: 'MARGIN',
  status: 'published',
  order: 3,
  category: 'Interactive software experience',
  line: 'A better way to see feedback.',
  summary: 'A creative collaboration platform demonstrated through a fully interactive digital experience.',
  origin: 'Self-initiated concept',
  year: 2026,
  scope: ['Brand identity', 'Interface design', 'Product demonstration', '3D artwork', 'Motion', 'Frontend development'],
  world: { ground: '#1a2df0', text: '#ffffff', accent: '#caff49', scheme: 'dark' },
  hero: {
    wide: { src: 'margin/form03-hero', alt: 'Seven polished steel and brass tubes swept into a numeral 3 against a cobalt wall, throwing a hard shadow.' },
    tall: { src: 'margin/form03-herotall', alt: '' },
  },
  live: { href: '/live/margin/index.html', label: 'Use the live product' },
  meta: {
    title: 'MARGIN: a visual review tool you can use',
    description:
      'How BuildFlux designed and built MARGIN, a self-initiated concept: identity, interface, 3D campaign artwork and a working product demonstration in the browser.',
  },
};

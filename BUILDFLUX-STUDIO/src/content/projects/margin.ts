import type { Project } from '../types';

/** the ground behind MARGIN's screens, the same as behind its phones */
export const PAPER = '#dad8ff';

export const margin: Project = {
  slug: 'margin',
  name: 'MARGIN',
  status: 'published',
  order: 3,
  summary: 'A tool where design teams comment on pictures, compare versions and approve them. I invented the company and built the product, so you can try it.',
  kind: 'A review tool for design teams',
  did: 'I designed the brand and the interface, made the artwork inside it and built a demo that you can use yourself.',
  origin: 'Self-initiated concept project',
  year: 2026,
  scope: ['Brand identity', 'Interface design', 'Product demonstration', '3D artwork', 'Motion', 'Frontend development'],
  shows: ['digital', 'websites'],
  world: { ground: '#1a2df0', text: '#ffffff', scheme: 'dark', accent: '#caff49' },
  card: 'margin/app-board',
  hero: {
    wide: { src: 'margin/ui-hero', alt: 'The MARGIN website: the headline “Feedback belongs on the work” across a cobalt picture of a steel sculpture.' },
    tall: { src: 'margin/ui-mobile-hero', alt: '' },
  },
  first: {
    type: 'full',
    art: { src: 'margin/ui-annotation', alt: 'Commenting in MARGIN. Numbered pins sit on a picture, and beside it are the comments that belong to them.' },
    tall: 'margin/ui-mobile-comments',
    caption: 'Comments in MARGIN. Every one of them is tied to its place in the picture.',
    ground: PAPER,
  },
  share: '/share/margin.jpg',
  live: { href: '/live/margin/index.html', label: 'Try the demo' },
  meta: {
    title: 'MARGIN, a review tool you can use',
    description:
      'How BuildFlux designed and built MARGIN, a self-initiated concept: identity, interface, 3D campaign artwork and a working product demonstration in the browser.',
  },
  story: [
    { type: 'custom', id: 'margin/live' },
    {
      type: 'text',
      title: 'Comments stay on the object',
      body: [
        'A comment in MARGIN remembers where it is on the work, not where it was on the screen. This one says: third tube, half way along.',
        'So the same comment is in the right place on the first draft, on the revision, on the poster and on the 3D model. Turn the model, and the pin stays where it belongs.',
      ],
    },
    { type: 'custom', id: 'margin/places' },
    {
      type: 'text',
      title: 'Two versions, one line',
      body: ['The line between the versions can be dragged. Whatever is asked for in a comment can be checked right there: the title moved, two tubes turned to brass, and the light got harder.'],
    },
    {
      type: 'compare',
      before: { src: 'margin/form03-landscape-v1', alt: 'Version 01: an all-steel sculpture in soft light, overlapping the title.' },
      after: { src: 'margin/form03-landscape-v2', alt: 'Version 02: the sculpture moved clear of the title, two tubes in brass, hard light and a strong shadow.' },
      labels: ['Version 01', 'Version 02'],
      ground: PAPER,
    },
    {
      type: 'text',
      title: 'The brand',
      body: [
        'A printed page has a margin, and the margin is where people write what they think. That is where the name comes from.',
        'The sign is a comment pin with three round corners and a sharp one. The sharp corner always points at the thing being discussed. Cards, buttons and portraits in the program follow the same shape.',
      ],
    },
    { type: 'custom', id: 'margin/mark' },
    {
      type: 'text',
      title: 'Something to review',
      body: ['A review tool filled with placeholders proves nothing. So I also made the work inside it: an advertising campaign, packaging, a magazine and a moving logo. All of it was designed, modelled and rendered for this project.'],
    },
    {
      type: 'full',
      art: { src: 'margin/ui-board', alt: 'The project board of the MARGIN application with four pieces of work, each with its review status.' },
      caption: 'The four pieces in the program, each at a different point of its review.',
      ground: PAPER,
    },
    {
      type: 'pair',
      left: { src: 'studio/mono-cap', alt: 'Close view of white packaging: a black lid in front of a white bottle, with a long shadow across the label.' },
      right: { src: 'margin/offset-poster-v2', alt: 'A magazine poster: the word OFFSET printed twice in red and blue, out of register.' },
      caption: 'Packaging and a magazine cover, made for the demo.',
    },
    { type: 'full', art: { src: 'margin/form03-loop', alt: 'Close view of polished steel and brass tubes bending through a curve in front of a cobalt wall.' }, caption: 'The campaign: seven steel and brass tubes, bent into the number 3.' },
    { type: 'custom', id: 'margin/phones' },
    {
      type: 'text',
      title: 'How it is built',
      body: [
        'React, TypeScript and plain CSS. Everything also works from the keyboard and with motion switched off.',
        'It passes 159 checks in a real browser and 42 unit tests, and the first view of the desktop site weighs 281 KB.',
      ],
    },
  ],
};

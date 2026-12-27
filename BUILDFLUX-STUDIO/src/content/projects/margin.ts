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
  world: { ground: '#1a2df0', text: '#ffffff', accent: '#caff49', scheme: 'dark', face: 'gothic' },
  hero: {
    wide: { src: 'margin/form03-hero', alt: 'Seven polished steel and brass tubes swept into a numeral 3 against a cobalt wall, throwing a hard shadow.' },
    tall: { src: 'margin/form03-herotall', alt: '' },
    front: 'margin/form03-hero-cut',
  },
  share: '/share/margin.jpg',
  live: { href: '/live/margin/index.html', label: 'Use the live product' },
  meta: {
    title: 'MARGIN, a review tool you can use',
    description:
      'How BuildFlux designed and built MARGIN, a self-initiated concept: identity, interface, 3D campaign artwork and a working product demonstration in the browser.',
  },
  story: [
    {
      type: 'statement',
      text: 'MARGIN is a review tool for visual work. It is not a real company.',
      body: [
        'We invented the brand, the product and the work inside it, then built all of it as if it were real. Pin a comment to a picture, hold two versions against each other, approve the one that is right.',
        'It is a study in showing software by letting people use it.',
      ],
    },
    { type: 'full', art: { src: 'margin/ui-hero', alt: 'The MARGIN home page. The headline “Feedback belongs on the work” runs across the page and onto the cobalt artwork, and its full stop is a green comment pin.' } },
    {
      type: 'text',
      title: 'The name is the idea',
      body: [
        'A printed page has a margin, and the margin is where people write what they think. MARGIN is that margin for visual work, so the site takes the name literally. One blue rule runs down its left side, and the full stop of every headline is a comment pin.',
        'The pin has three round corners and a sharp one. The sharp corner always points at the thing being discussed. Cards, avatars and the main button follow the same rule. It is the only rule for shapes in the whole interface.',
      ],
    },
    { type: 'custom', id: 'margin/mark' },
    {
      type: 'text',
      title: 'Comments belong to the object',
      body: [
        'A comment remembers where it is on the work, not where it was on the screen. This one says: third tube, half way along.',
        'The 3D scene exports the position of every tube for every version and format. So one comment is in the right place on the first draft, on the revision, on the poster and on the model you can turn.',
      ],
    },
    {
      type: 'full',
      art: { src: 'margin/ui-annotation', alt: 'Commenting in MARGIN. A green pin sits on the artwork, and a thin line leads from it to the margin, where the comment “Let the light fall off here” is being written.' },
      caption: 'A comment being written. The line ties it to its place on the work.',
    },
    { type: 'custom', id: 'margin/places' },
    { type: 'custom', id: 'margin/revision' },
    {
      type: 'compare',
      before: { src: 'margin/form03-landscape-v1', alt: 'Version 01: an all-steel sculpture in soft light, overlapping the title.' },
      after: { src: 'margin/form03-landscape-v2', alt: 'Version 02: the sculpture moved clear of the title, two tubes in brass, hard light and a strong shadow.' },
      labels: ['Version 01', 'Version 02'],
    },
    {
      type: 'text',
      title: 'Something worth reviewing',
      body: [
        'A review tool filled with placeholders proves nothing. So the demonstration holds a campaign, a packaging range, a magazine and a motion ident. All of them were designed, modelled and rendered for it.',
      ],
    },
    {
      type: 'full',
      art: { src: 'margin/ui-board', alt: 'The project board of the MARGIN application with four pieces of work: FORM / 03, OFFSET, STUDIO 08 and MONO, each with its review status.' },
      caption: 'The four pieces in the application, each at a different point of its review.',
    },
    {
      type: 'pair',
      lead: 'left',
      left: { src: 'studio/mono-cap', alt: 'Close view of the MONO range: a black lid in front of a white bottle, with a long shadow across the label.' },
      right: { src: 'margin/offset-poster-v2', alt: 'The OFFSET poster: the word OFFSET printed twice in red and blue, out of register.' },
    },
    { type: 'full', art: { src: 'studio/offset-stack', alt: 'A stack of OFFSET magazines close up, with overprinted red and blue shapes on the cover.' } },
    {
      type: 'pair',
      lead: 'right',
      left: { src: 'margin/form03-macro', alt: 'Macro view of the FORM / 03 sculpture: steel and brass tubes bending through a tight curve.' },
      right: { src: 'studio/mono-label', alt: 'The MONO label on a white bottle, with the edge of a shadow running through it.' },
    },
    { type: 'custom', id: 'margin/phones' },
    {
      type: 'text',
      title: 'What holds it up',
      body: [
        'React, TypeScript and plain CSS. One store holds everything a visitor can change, so a comment left in one section is already there in the next. The scroll film is a function of position, which makes going back exact.',
        'Everything works from the keyboard and with motion switched off. It passes 159 checks in a real browser and 42 unit tests, and the first view of the desktop site weighs 281 KB.',
      ],
    },
    { type: 'custom', id: 'margin/live' },
  ],
};

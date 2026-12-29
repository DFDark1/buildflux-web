import type { Project } from '../types';

/** Every number here is from aurel/documentation. There is no film and no version for the browser yet, so none is mentioned. */
export const aurel: Project = {
  slug: 'aurel',
  name: 'AUREL H1',
  status: 'published',
  order: 2,
  kind: 'Over-ear headphones',
  did: 'Designed down to the last stitch and photographed like a real pair, without a camera.',
  summary: 'Headphones that show how close a picture can come to leather, metal and cloth before a product exists.',
  origin: 'Self-initiated concept project',
  year: 2026,
  scope: ['Product design', '3D model', 'Materials and light', 'Product renders', 'Moving joints'],
  shows: ['visualization'],
  world: { ground: '#e8e0d5', text: '#1b1713', scheme: 'light' },
  card: { src: 'aurel/whole', focus: '50% 30%', fades: true, edge: ['#e6ded4', '#e6dfd4', '#e6dfd4', '#e7e0d4', '#e7e0d4', '#e8e0d4', '#e4ded2', '#e4dccf', '#e8e1d4'] },
  hero: {
    wide: { src: 'aurel/hero', alt: 'Over-ear headphones in champagne metal with ivory leather cushions, floating above a light ground.' },
    tall: { src: 'aurel/hero-tall', alt: '' },
  },
  first: {
    type: 'full',
    art: { src: 'aurel/hero', alt: 'Over-ear headphones in champagne metal with ivory leather cushions, floating above a light ground. One cup shows its cushion, the other its oval brushed plate and the volume wheel.' },
    tall: 'aurel/hero-tall',
    caption: 'Not a photograph: every part of this picture was modelled and lit.',
    focus: '50% 25%',
  },
  share: '/share/aurel.jpg',
  meta: {
    title: 'AUREL H1, headphones you can almost feel',
    description: 'How BuildFlux designed, modelled and lit AUREL H1, a self-initiated concept: headphones with simulated leather, 16,840 real threads and joints that move.',
  },
  story: [
    {
      type: 'text',
      title: 'Leather that folds by itself',
      body: [
        'Nobody drew the wrinkles in this leather. A sheet with a little too much material was laid over the foam and settled until the surplus folded.',
        'So the folds are where real leather would crease, next to the seams, and the left cushion is not a copy of the right one.',
      ],
    },
    {
      type: 'full',
      art: { src: 'aurel/leather', alt: 'Very close view of an ivory leather cushion with fine grain, small folds and a twisted seam. Behind it, the champagne metal of the ear cup with three tiny microphone holes.' },
      caption: 'Each cushion has 97 stitches, and each stitch is twisted from three threads.',
    },
    {
      type: 'text',
      title: 'Everything where the hand is',
      body: [
        'Volume wheel, play and power sit on one line at the back of the right cup, where thumb and index finger land.',
        'Bronze is only where something turns. It is the one accent on the whole product.',
      ],
    },
    {
      type: 'full',
      art: { src: 'aurel/controls', alt: 'Very close view of the right ear cup: a knurled volume wheel between a small plus and minus, a bronze hinge above it, a play key below, and the brushed plate beside them.' },
      caption: 'The volume wheel is 11.2 mm wide, with 58 teeth.',
    },
    {
      type: 'pair',
      left: { src: 'aurel/front', alt: 'The headphones exactly from the front. A narrow band of cloth hangs free under the metal bow.' },
      right: { src: 'aurel/side', alt: 'The headphones exactly from the side: an oval cup with a brushed plate, held by a thin arch.' },
      caption: 'The same thin crescent of air twice: under the headband, and above the ear cup.',
    },
    {
      type: 'text',
      title: 'What is inside',
      body: [
        'Cushion, speaker, chamber, circuit board, frame, metal shell, plate: every cup is built in eleven layers, and they all come apart along one line.',
        'The inside is made to be looked at. The parts fit into each other, but the circuit board does not work.',
      ],
    },
    {
      type: 'full',
      art: { src: 'aurel/inside', alt: 'The right ear cup taken apart into its layers, which float in a row: leather cushion, rings, mesh, the parts of the speaker, a circuit board, a frame, the metal shell and the plate.' },
      caption: 'The right ear cup, from the cushion on the left to the plate on the right.',
    },
    {
      type: 'text',
      title: 'It moves like a real pair',
      body: [
        'The headband pulls out by 25 mm on each side, the cups tilt in their arches and turn flat for a bag. The cushions come off.',
        'Thirteen positions were tested, to be sure that no part runs into another one.',
      ],
      list: [
        { term: 'Size', detail: '199 mm high and 170 mm wide' },
        { term: 'Cloth and seams', detail: '16,840 threads, every one of them modelled' },
        { term: 'Materials', detail: '48, all calculated, without a single photo' },
      ],
    },
    {
      type: 'full',
      art: { src: 'aurel/flat', alt: 'The headphones lying on a table with both cups turned flat, so that the brushed plates with the AUREL lettering face up. The woven inside of the headband is visible.' },
      caption: 'Turned flat, as it would lie in a bag.',
    },
    {
      type: 'full',
      art: { src: 'aurel/positions', alt: 'Six small pictures of the headphones: at rest, opened wide as if worn, pulled out, turned flat, with one cushion taken off, and with one cup taken apart.' },
      caption: 'At rest, worn, pulled out, turned flat, one cushion off, one cup taken apart.',
      ground: '#e7e4de',
    },
  ],
};

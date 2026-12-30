/** Earlier films of this name may still be in somebody's browser. The number makes them new files: raise it with every new cut. */
const NEW = '?v=5';

export const reel = {
  title: 'Showreel',
  text: 'Three projects in half a minute. Everything in it was modelled, lit and built from scratch.',
  /** silent and light, for the page. They begin in the middle of the film, because it opens in black. The second one is cut for phones */
  loop: `/video/reel-loop.mp4${NEW}`,
  loopTall: `/video/reel-loop-tall.mp4${NEW}`,
  /** full quality, for the player. The second one is cut for phones */
  film: `/video/reel.mp4${NEW}`,
  filmTall: `/video/reel-tall.mp4${NEW}`,
  /** the second of the large films at which the ones on the page begin: the first picture of AUREL. compose.mjs prints it */
  begins: 316 / 24,
  /** what one can jump to, in seconds of the large films */
  parts: [
    { slug: 'vanta', name: 'VANTA K75 HE', kind: 'A magnetic keyboard', from: 0 },
    { slug: 'aurel', name: 'AUREL H1', kind: 'Over-ear headphones', from: 316 / 24 },
    { slug: 'margin', name: 'MARGIN', kind: 'A review tool for design teams', from: 442 / 24 },
  ],
  /** which project is seen from which second on. MARGIN's artwork comes before AUREL as well, and at the end there is only the name */
  seen: [
    [0, 'vanta'],
    [224 / 24, 'margin'],
    [316 / 24, 'aurel'],
    [441 / 24, 'margin'],
  ],
  name: { wide: 583 / 24, tall: 530 / 24 },
  poster: 'studio/reel',
  posterTall: 'studio/reel-tall',
  alt: 'A still from the BuildFlux showreel: the volume wheel of the AUREL headphones, between champagne metal and an ivory leather cushion.',
  /** what can be seen in it, for people who cannot see it */
  description: `/video/reel.vtt${NEW}`,
  descriptionTall: `/video/reel-tall.vtt${NEW}`,
  open: 'Watch it large',
} as const;

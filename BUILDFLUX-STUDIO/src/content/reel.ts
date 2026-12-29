/** Earlier films of this name may still be in somebody's browser. The number makes them new files: raise it with every new cut. */
const NEW = '?v=3';

export const reel = {
  title: 'Showreel',
  text: 'Our three projects in 28 seconds. Everything in it was modelled, lit and built by us.',
  /** silent and light, for the page. They begin in the middle of the film, because it opens in black. The second one is cut for phones */
  loop: `/video/reel-loop.mp4${NEW}`,
  loopTall: `/video/reel-loop-tall.mp4${NEW}`,
  /** full quality, for the player. The second one is cut for phones */
  film: `/video/reel.mp4${NEW}`,
  filmTall: `/video/reel-tall.mp4${NEW}`,
  /** the second of the large films at which the ones on the page begin: the first picture of AUREL. compose.mjs prints it */
  begins: 316 / 24,
  poster: 'studio/reel',
  posterTall: 'studio/reel-tall',
  alt: 'A still from the BuildFlux showreel: the volume wheel of the AUREL headphones, between champagne metal and an ivory leather cushion.',
  /** what can be seen in it, for people who cannot see it */
  description: `/video/reel.vtt${NEW}`,
  descriptionTall: `/video/reel-tall.vtt${NEW}`,
  open: 'Watch it large',
} as const;

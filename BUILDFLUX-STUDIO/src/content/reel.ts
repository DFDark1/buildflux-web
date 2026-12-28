/** The first films of this name may still be in somebody's browser until January 2027. The number makes them new files. */
const NEW = '?v=2';

export const reel = {
  title: 'Showreel',
  text: 'What we do in 24 seconds. Every frame is from our own projects.',
  /** silent and light, for the page. The second one is cut for phones */
  loop: `/video/reel-loop.mp4${NEW}`,
  loopTall: `/video/reel-loop-tall.mp4${NEW}`,
  /** full quality, for the player */
  film: `/video/reel.mp4${NEW}`,
  poster: 'studio/reel',
  posterTall: 'margin/form03-macro',
  alt: 'A still from the BuildFlux showreel: polished steel and brass tubes in front of a cobalt wall.',
  /** what can be seen in it, for people who cannot see it */
  description: `/video/reel.vtt${NEW}`,
  open: 'Watch it large',
} as const;

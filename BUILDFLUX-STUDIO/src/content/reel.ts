export const reel = {
  /** silent and light, for the page. The second one is cut for screens that are taller than wide */
  loop: '/video/reel-loop.mp4',
  loopTall: '/video/reel-loop-tall.mp4',
  /** full quality, for the player */
  film: '/video/reel.mp4',
  poster: 'studio/reel',
  posterTall: 'margin/form03-macro',
  alt: 'A still from the BuildFlux reel: polished steel and brass tubes in front of a cobalt wall.',
  words: ['Watch', 'closely.'] as const,
  note: 'Studio reel. Every frame is from our own project files.',
  open: 'Play the reel',
} as const;

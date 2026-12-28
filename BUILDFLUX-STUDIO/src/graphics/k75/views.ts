import type { View } from './place';

/**
 * The views that exist as stills too. creative/scripts/vanta-assets.mjs draws the stills with exactly
 * these numbers, so the live keyboard can take the place of a picture without a jump.
 */

/** The home page: a little further away, in front of the studio's name. The still has floor to spare on all sides. */
export const HERO_WIDE = { t: 6.75, cover: true, dist: 1.22, rise: 0.003, zoom: 0.8 } as const satisfies View;
/**
 * How wide that still is, in windows: larger in ordinary ones, smaller in flat ones, where the
 * headline needs the room. Hero.module.css has the same rule for the picture and for the mask.
 */
export const heroWidth = (aspect: number) => Math.max(1, Math.min(1.25, 2.22 / aspect), 1.334 / aspect);
/** On tall screens the board is turned until it stands instead of lying. */
export const HERO_TALL = { t: 6.75, centre: 1, tall: 1, lift: 0.27, az: 30, el: 12, dist: 0.7, side: 0.022 } as const satisfies View;

/** The animations on the project page: the film's own camera, with the object in the middle of the picture. */
export const FIGURES = {
  light: { wide: { cover: true, dist: 1.04 }, narrow: { centre: 1, dist: 0.8 } },
  switch: { wide: { centre: 1, dist: 0.86, lift: 0.1 }, narrow: { centre: 1, dist: 0.5, lift: 0.06 } },
  inside: { wide: { centre: 1, dist: 0.97 }, narrow: { centre: 1, dist: 0.66 } },
  colours: { wide: { centre: 1, dist: 0.98 }, narrow: { centre: 1, dist: 0.74 } },
} as const satisfies Record<string, { wide: Omit<View, 't'>; narrow: Omit<View, 't'> }>;
/** the shape of the pictures: 16:9, and 4:5 on phones */
export const NARROW_FIGURE = 700;

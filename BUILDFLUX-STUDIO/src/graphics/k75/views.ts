import { smooth, span } from '@/animations/math';
import { moments, type MomentName } from '@/content/vanta';
import type { View } from './place';

/**
 * The views that exist as stills too. creative/scripts/vanta-assets.mjs draws the stills with exactly
 * these numbers, so the live keyboard can take the place of a picture without a jump.
 */

/** The home page: a little further away, in front of the studio's name. The still has floor to spare on all sides. */
export const HERO_WIDE = { t: 6.75, cover: true, dist: 1.22, rise: 0.003, zoom: 0.7 } as const satisfies View;
/**
 * That view for a window of any shape. In flat windows the board is smaller, because the headline
 * needs the room, and further to the right. In others it is lower. Both keep the name behind it
 * readable. Everywhere it is a little above the middle, because the headline stands below it.
 * Hero.module.css has the same three rules for the still and for the mask.
 */
export function heroWide(aspect: number): View {
  const width = Math.max(1.14, Math.min(1.43, 2.54 / aspect), 1.415 / aspect);
  const drop = Math.min(0.03, Math.max(0, 0.134 - 0.067 * aspect)) - 0.05;
  const aside = Math.min(0.06, Math.max(0, 0.36 - 0.54 / aspect));
  const zoom = HERO_WIDE.zoom * width;
  return { ...HERO_WIDE, zoom, lift: (-2 * drop) / zoom, side: (-aside * aspect) / zoom };
}
/** On tall screens the board is turned until it stands instead of lying. */
export const HERO_TALL = { t: 6.75, centre: 1, tall: 1, lift: 0.27, az: 30, el: 12, dist: 0.7, side: 0.022 } as const satisfies View;

/** The animations on the project page: the film's own camera, with the object in the middle of the picture. */
const FIGURES = {
  light: { wide: { cover: true, dist: 1.04 }, narrow: { centre: 1, dist: 0.87, lift: 0.06 } },
  switch: { wide: { centre: 1, dist: 0.86, lift: 0.16 }, narrow: { centre: 1, dist: 0.5, lift: 0.24 } },
  inside: { wide: { centre: 1, dist: 0.97 }, narrow: { centre: 1, dist: 0.66 } },
  colours: { wide: { centre: 1, dist: 0.98 }, narrow: { centre: 1, dist: 0.81, lift: 0.06 } },
} as const satisfies Record<string, { wide: Omit<View, 't'>; narrow: Omit<View, 't'> }>;
/** Second t of an animation, in a picture of 16:9 or, on phones, 4:5. */
export function figureView(show: MomentName, narrow: boolean, t: number): View {
  const view: View = { t, ...FIGURES[show][narrow ? 'narrow' : 'wide'] };
  if (show !== 'inside') return view;
  // closed, the board waits in the upper half, where it is seen first. As it opens it moves to the middle
  const open = smooth(span(t, moments.inside.from, moments.inside.to));
  return { ...view, lift: 0.34 * (1 - open) };
}
/** narrower windows than this get the pictures in 4:5 */
export const NARROW_FIGURE = 700;

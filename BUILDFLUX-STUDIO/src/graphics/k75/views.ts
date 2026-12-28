import { smooth, span } from '@/animations/math';
import { moments, type MomentName } from '@/content/vanta';
import type { View } from './place';
import data from './scene.json';

/**
 * The views that exist as stills too. creative/scripts/vanta-assets.mjs draws the stills with exactly
 * these numbers, so the live keyboard can take the place of a picture without a jump.
 */

/** VANTA's picture for tall screens: the board is turned until it stands instead of lying. */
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

const RAD = Math.PI / 180;
/** half the board in mm: to the side, to the back, upwards */
const [HALF_X, HALF_Y, HALF_Z] = [162, 69, 20];
/** half the width that the lens sees at a distance of 1 */
const HALF_VIEW = data.sensor / (2 * data.lens);
/** the film's camera at the moment the colours are shown: round the board, up, and how far away */
const FILM = { az: -25, el: 47, dist: 1010 };
/** where the visitor finds the board, and how low and how high the eye can go */
export const TURN = { az: FILM.az, el: FILM.el, low: 12, high: 78 } as const;
/**
 * The closed keyboard from any side, turned by the visitor. It moves back as far as it has to for the
 * whole board to stay in the picture. At first the picture is the same as the still of the colours.
 */
export function turnedView(az: number, el: number, narrow: boolean): View {
  const [a, e] = [az * RAD, el * RAD];
  const across = HALF_X * Math.abs(Math.cos(a)) + HALF_Y * Math.abs(Math.sin(a));
  const deep = HALF_X * Math.abs(Math.sin(a)) + HALF_Y * Math.abs(Math.cos(a));
  const high = deep * Math.sin(e) + HALF_Z * Math.cos(e);
  const wide = narrow ? 0.932 * Math.max(across, high * 0.8) : 1.041 * Math.max(across, (high * 16) / 9);
  // the end that comes towards the eye looks larger, so it needs more room
  const far = wide / HALF_VIEW + deep * Math.cos(e);
  return { t: moments.colours.from, centre: 1, az: az - FILM.az, el: el - FILM.el, dist: far / FILM.dist, lift: narrow ? 0.06 : 0 };
}

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same, and how far it is taken apart: 0 closed, 1 open. In between the film runs backwards to the moment at which everything floats. */
export function apartView(az: number, el: number, open: number, narrow: boolean): View {
  const shut = turnedView(az, el, narrow);
  if (!open) return shut;
  const wide = figureView('inside', narrow, moments.inside.to);
  // the layers are read from the side, so the eye goes up only half as far
  const apart = { ...wide, lift: 0, az: az - TURN.az, el: Math.min(24, Math.max(-6, (el - TURN.el) / 2)) };
  const k = smooth(open);
  const between = (key: 'az' | 'el' | 'dist' | 'lift') => mix(shut[key] ?? 0, apart[key] ?? 0, k);
  return { t: mix(shut.t, apart.t, open), centre: 1, az: between('az'), el: between('el'), dist: between('dist'), lift: between('lift') };
}

import { describe, expect, it } from 'vitest';
import { LETTER, LINE, titleMetrics } from '@/sections/home/title/metrics';
import { extentAt } from '@/graphics/ribbon/path';

/** width, height, padding, bar, height of the words below: as the stylesheet computes them */
const VIEWPORTS: [number, number, number, number, number][] = [
  [1920, 1080, 44, 76, 277],
  [1440, 900, 36, 68, 249],
  [1366, 768, 34, 60, 237],
  [1024, 768, 26, 60, 205],
  [768, 1024, 19, 76, 287],
  [430, 932, 16, 71, 257],
  [390, 844, 16, 64, 254],
  [375, 812, 16, 62, 252],
  [320, 568, 16, 60, 247],
];

describe.each(VIEWPORTS)('title at %i × %i', (W, H, pad, nav, foot) => {
  const m = titleMetrics(W, H, pad, nav, foot);
  it('stays between the bar and the words', () => {
    expect(m.y).toBeGreaterThanOrEqual(nav);
    expect(m.y + m.h).toBeLessThanOrEqual(Math.max(H - foot, m.y + 170) + 1);
  });
  it('leaves the letters room next to the product', () => {
    const product = 2.72 * m.size;
    const rest = m.w - m.s - m.g * 2 - product;
    expect(rest).toBeGreaterThan(m.w * 0.24);
    if (!m.tall) expect(rest / 4).toBeGreaterThan(m.s * 1.9);
  });
  it('has a stroke that can be read', () => {
    expect(m.s).toBeGreaterThanOrEqual(15);
    expect(m.s / m.h).toBeLessThan(0.14);
  });
});

it('really is a line in the first pose and a curve in the second', () => {
  const width = (a: number) => extentAt(a).max - extentAt(a).min;
  expect(width(LINE)).toBeLessThan(1);
  expect(width(LETTER)).toBeGreaterThan(2.6);
});

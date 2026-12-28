import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { mediaEntry, mediaFile } from '@/components/Picture';
import { process as steps } from '@/content/process';
import { findProject, nextProject, projects, published } from '@/content/projects';
import { reel } from '@/content/reel';
import { services } from '@/content/services';
import { studio } from '@/content/studio';
import type { Block } from '@/content/types';
import { film } from '@/content/vanta';
import { worlds } from '@/content/worlds';
import { place } from '@/sections/home/worlds/Worlds';

const art = (b: Block): string[] => {
  if (b.type === 'full') return [b.art.src, ...(b.tall ? [b.tall] : [])];
  if (b.type === 'pair') return [b.left.src, b.right.src];
  if (b.type === 'compare') return [b.before.src, b.after.src];
  if (b.type === 'film') return [b.poster.src];
  return [];
};

describe('projects that are not finished', () => {
  it('AUREL is known but not public', () => {
    expect(projects.filter((p) => p.status !== 'published').map((p) => p.slug)).toEqual(['aurel']);
    expect(findProject('aurel')).toBeUndefined();
    expect(published.map((p) => p.slug)).toEqual(['vanta', 'margin']);
  });
  it('no visible text mentions it', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const hits = files('src').filter((f) => /\.(tsx?|css|json)$/.test(f) && !/content\/projects\/(aurel|index)\.ts$/.test(f) && /\baurel\b/i.test(readFileSync(f, 'utf8')));
    expect(hits).toEqual([]);
  });
  it('every case study leads to the next one, in a circle', () => {
    expect(nextProject('vanta')?.slug).toBe('margin');
    expect(nextProject('margin')?.slug).toBe('vanta');
  });
});

describe('every project says what it is', () => {
  it.each(projects.map((p) => [p.name, p] as const))('%s', (_, p) => {
    expect(p.origin).toBe('Self-initiated concept');
    expect(p.meta.description.length).toBeLessThanOrEqual(190);
    expect(JSON.stringify(p)).not.toMatch(/\b(client said|testimonial|conversion rate|increased sales)\b/i);
  });
});

describe('pictures', () => {
  const used = [
    ...published.flatMap((p) => [p.hero!.wide.src, p.hero!.tall.src, ...(p.hero!.front ? [p.hero!.front] : []), ...p.story!.flatMap(art)]),
    ...services.map((s) => s.picture.src),
    ...worlds.flatMap((w) => [w.wide, w.tall].filter((x): x is string => Boolean(x))),
    ...steps.formats.map((f) => f.src),
    studio.set.src,
    reel.poster,
    reel.posterTall,
    ...film.scenes.map((s) => s.still.src),
    ...film.editions.map((e) => e.still),
    'studio/letter',
  ];
  it.each([...new Set(used)])('%s exists in every size and format', (src) => {
    for (const w of mediaEntry(src).widths) for (const ext of ['avif', 'webp'] as const) expect(existsSync(path.join('public', mediaFile(src, w, ext)))).toBe(true);
  });
});

it('cutouts really are cut out', async () => {
  for (const p of published) {
    if (!p.hero!.front) continue;
    const src = p.hero!.front;
    for (const w of mediaEntry(src).widths) for (const ext of ['avif', 'webp'] as const) {
      const { channels } = await sharp(path.join('public', mediaFile(src, w, ext))).stats();
      expect(channels).toHaveLength(4);
      expect(channels[3]!.min).toBeLessThan(5);
      expect(channels[3]!.max).toBeGreaterThan(250);
    }
  }
});

it('the wall behind the keyboard has the shape of the hero picture and a hole where the board is', async () => {
  for (const p of published) {
    if (!p.hero!.matte) continue;
    const { w, h } = mediaEntry(p.hero!.wide.src);
    const file = path.join('public/projects', p.hero!.matte);
    const { width, height } = await sharp(file).metadata();
    expect(width / height).toBeCloseTo(w / h, 3);
    const { data } = await sharp(file).extractChannel('alpha').raw().toBuffer({ resolveWithObject: true });
    const at = (x: number, y: number) => data[Math.round(y * (height - 1)) * width + Math.round(x * (width - 1))]!;
    expect(at(0.5, 0.5)).toBeLessThan(8);
    for (const [x, y] of [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]] as const) expect(at(x, y)).toBeGreaterThan(247);
  }
});

describe('the worlds', () => {
  it('rest at each world and move steadily between them', () => {
    expect(place(0)).toBe(0);
    expect(place(1)).toBe(worlds.length - 1);
    let last = 0;
    for (let p = 0; p <= 1.0001; p += 0.002) {
      const x = place(p);
      expect(x).toBeGreaterThanOrEqual(last - 1e-9);
      expect(x - last).toBeLessThan(0.05);
      last = x;
    }
    // a little past the middle of the strip nothing moves: the world just stands open
    expect(place(1 / 3 + 0.03)).toBe(1);
    expect(place(1 / 3 - 0.03)).toBe(1);
  });
});

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mediaEntry, mediaFile } from '@/components/Picture';
import { process as steps } from '@/content/process';
import { findProject, nextProject, projects, published } from '@/content/projects';
import { reel } from '@/content/reel';
import { services } from '@/content/services';
import { studio } from '@/content/studio';
import type { Block } from '@/content/types';
import { editions, moments } from '@/content/vanta';

const art = (b: Block): string[] => {
  if (b.type === 'full') return [b.art.src, ...(b.tall ? [b.tall] : [])];
  if (b.type === 'pair') return [b.left.src, b.right.src];
  if (b.type === 'compare') return [b.before.src, b.after.src];
  if (b.type === 'film') return [b.poster.src];
  if (b.type === 'moment' && b.show === 'colours') return ['vanta/from-colours', 'vanta/from-colours-tall'];
  if (b.type === 'moment') return [`vanta/${b.show}`, `vanta/from-${b.show}`, `vanta/from-${b.show}-tall`];
  return [];
};

describe('projects that are not finished', () => {
  it('they are not public, and no visible text mentions them', () => {
    const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));
    const sources = files('src').filter((f) => /\.(tsx?|css|json)$/.test(f));
    for (const { slug } of projects.filter((p) => p.status !== 'published')) {
      expect(findProject(slug)).toBeUndefined();
      const own = new Set([slug, 'index'].map((n) => path.join('src/content/projects', `${n}.ts`)));
      expect(sources.filter((f) => !own.has(f) && new RegExp(`\\b${slug}\\b`, 'i').test(readFileSync(f, 'utf8')))).toEqual([]);
    }
  });
  it('the public ones are in this order', () => expect(published.map((p) => p.slug)).toEqual(['vanta', 'aurel', 'margin']));
  it('every case study leads to the next one, in a circle', () => {
    expect(nextProject('vanta')?.slug).toBe('aurel');
    expect(nextProject('aurel')?.slug).toBe('margin');
    expect(nextProject('margin')?.slug).toBe('vanta');
  });
});

describe('every project says what it is', () => {
  it.each(projects.map((p) => [p.name, p] as const))('%s', (_, p) => {
    expect(p.origin).toBe('Self-initiated concept project');
    expect(p.kind.length).toBeLessThan(40);
    expect(p.meta.description.length).toBeLessThanOrEqual(190);
    expect(JSON.stringify(p)).not.toMatch(/\b(client said|testimonial|conversion rate|increased sales)\b/i);
  });
});

describe('pictures', () => {
  const used = [
    'margin/app-board',
    ...published.flatMap((p) => [p.hero!.wide.src, p.hero!.tall.src, ...(p.first ? art(p.first) : []), ...p.story!.flatMap(art)]),
    ...services.map((s) => s.picture.src),
    ...steps.steps.map((s) => s.picture.src),
    ...editions.map((e) => e.picture),
    studio.set.src,
    reel.poster,
    reel.posterTall,
  ];
  it.each([...new Set(used)])('%s exists in every size and format', (src) => {
    for (const w of mediaEntry(src).widths) for (const ext of ['avif', 'webp'] as const) expect(existsSync(path.join('public', mediaFile(src, w, ext)))).toBe(true);
  });
});

describe('nothing moves by itself for more than five seconds', () => {
  it.each(Object.entries(moments))('%s', (_, m) => {
    expect(m.seconds).toBeLessThanOrEqual(5);
    expect(m.to).toBeGreaterThanOrEqual(m.from);
    if (m.to > m.from) expect(m.seconds).toBeGreaterThan(1);
  });
});

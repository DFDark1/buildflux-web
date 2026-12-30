import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { mediaEntry, mediaFile } from '@/components/Picture';
import { about } from '@/content/about';
import { hero } from '@/content/home';
import { inquiry } from '@/content/inquiry';
import { PORTFOLIO, WEBSITE, placeOf, portfolio } from '@/content/place';
import { process as steps } from '@/content/process';
import { findProject, nextProject, projects, published } from '@/content/projects';
import { questions } from '@/content/questions';
import { reel } from '@/content/reel';
import { findService, services, servicesFor } from '@/content/services';
import { site } from '@/content/site';
import type { Block } from '@/content/types';
import { editions, moments } from '@/content/vanta';
import { CIRCLE, UPPER } from '../../creative/showreel/studio08';

const art = (b: Block): string[] => {
  if (b.type === 'full') return [b.art.src, ...(b.tall ? [b.tall] : [])];
  if (b.type === 'pair') return [b.left.src, b.right.src];
  if (b.type === 'compare') return [b.before.src, b.after.src];
  if (b.type === 'film') return [b.poster.src];
  if (b.type === 'custom' && b.id === 'vanta/configurator') return ['vanta/from-colours', 'vanta/from-colours-tall'];
  if (b.type === 'moment') return [`vanta/${b.show}`, `vanta/${b.show}-tall`, `vanta/from-${b.show}`, `vanta/from-${b.show}-tall`];
  return [];
};

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]));

describe('BuildFlux is one person', () => {
  it('so nothing on the site, in its titles, messages or film descriptions says "we"', () => {
    const texts = [...files('src').filter((f) => /\.tsx?$/.test(f)), ...files('public/video').filter((f) => f.endsWith('.vtt'))];
    const found = texts.flatMap((f) =>
      readFileSync(f, 'utf8')
        .replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/.*$/gm, '')
        .split('\n')
        .filter((line) => /\b(we|us|our|ours|ourselves|we’re|we’ll|we’ve)\b/i.test(line))
        .map((line) => `${f}: ${line.trim()}`),
    );
    expect(found).toEqual([]);
  });
  it('and it says so at once, wherever somebody may arrive', () => {
    for (const text of [hero.text, about.title, site.description, portfolio.description, questions.list[0].answer]) expect(text).toMatch(/one person/i);
    expect(hero.title.join(' ')).toMatch(/^I /);
  });
});

describe('projects that are not finished', () => {
  it('they are not public, and no visible text mentions them', () => {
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

describe('every service says what it is, what one gets and what is needed', () => {
  it.each(services.map((s) => [s.title, s] as const))('%s', (_, s) => {
    expect(s.slug).toMatch(/^[a-z0-9-]+$/);
    expect(findService(s.slug)).toBe(s);
    expect(s.short.length).toBeLessThan(42);
    expect(s.meta.title.length).toBeLessThanOrEqual(60);
    expect(s.meta.description.length).toBeLessThanOrEqual(190);
    for (const t of [s.get, s.need, s.page.intro]) expect(t).toMatch(/\.$/);
    expect(s.id in inquiry.fromSection).toBe(true);
    // no prices, no promises about results, nobody who is not a customer
    expect(JSON.stringify([s, questions])).not.toMatch(/[$€£]\s?\d|\d\s?(usd|eur|czk)|\b(clients say|trusted by|award|guarantee|sales increase)/i);
  });
  it('their examples are projects that exist', () => {
    const linked = services.flatMap((s) => s.page.story.flatMap((b) => (b.type === 'text' && b.link ? [b.link.project] : [])));
    expect(linked.length).toBeGreaterThanOrEqual(services.length);
    for (const slug of linked) expect(findProject(slug)).toBeDefined();
  });
  it('every project shows at least one of them, and every one of them has a project', () => {
    for (const p of published) {
      expect(p.shows.length).toBeGreaterThan(0);
      // all four are linked at the end of its page, those that it shows first
      expect(servicesFor(p.shows).map((s) => s.id).slice(0, p.shows.length)).toEqual(p.shows);
      expect(servicesFor(p.shows)).toHaveLength(services.length);
    }
    expect(new Set(published.flatMap((p) => p.shows)).size).toBe(services.length);
  });
});

describe('the portfolio for marketplaces', () => {
  it('is recognised by its address, and only by that', () => {
    for (const path of ['/portfolio', '/portfolio/vanta']) expect(placeOf(path)).toBe(PORTFOLIO);
    for (const path of ['/', '/work/vanta', '/contact', '/portfolios']) expect(placeOf(path)).toBe(WEBSITE);
  });
  it('has no address, and its links stay inside', () => {
    expect(PORTFOLIO.contact).toBe(false);
    expect(JSON.stringify([portfolio, services, questions, published])).not.toMatch(/@[\w-]+\.|mailto|gmail|\/contact/);
    for (const n of portfolio.navigation) expect(n.href.startsWith('/portfolio#')).toBe(true);
  });
});

describe('pictures', () => {
  const used = [
    'margin/app-board',
    ...published.flatMap((p) => [p.hero!.wide.src, p.hero!.tall.src, ...(p.first ? art(p.first) : []), ...p.story!.flatMap(art)]),
    ...services.flatMap((s) => [s.picture.src, ...(s.card ? [s.card.src, ...(s.card.wide ? [s.card.wide] : [])] : []), ...art(s.page.first), ...s.page.story.flatMap(art)]),
    ...steps.steps.map((s) => s.picture.src),
    ...editions.flatMap((e) => [e.picture, `${e.picture}-tall`]),
    about.set.src,
    ...published.map((p) => p.card.src),
    reel.poster,
    reel.posterTall,
  ];
  it.each([...new Set(used)])('%s exists in every size and format', (src) => {
    for (const w of mediaEntry(src).widths) for (const ext of ['avif', 'webp'] as const) expect(existsSync(path.join('public', mediaFile(src, w, ext)))).toBe(true);
  });
});

describe('the showreel', () => {
  it.each([
    ['for computers', reel.film, reel.description],
    ['for phones', reel.filmTall, reel.descriptionTall],
  ])('%s: the films and their descriptions exist, and AUREL is where the page begins', (_, film, description) => {
    for (const file of [film, description, reel.loop, reel.loopTall]) expect(existsSync(path.join('public', file.split('?')[0]!))).toBe(true);
    const cues = readFileSync(path.join('public', description.split('?')[0]!), 'utf8').split('\n\n').slice(1);
    const aurel = cues.find((c) => c.includes('AUREL'))!.match(/00:(\d+\.\d+) -->/)![1]!;
    expect(Math.abs(+aurel - reel.begins)).toBeLessThan(0.002);
    // what is marked below the film is what the description says at that moment, give or take two frames
    const start = (words: RegExp) => +cues.find((c) => words.test(c))!.match(/00:(\d+\.\d+) -->/)![1]!;
    const told = [0, start(/steel and brass/), start(/AUREL/), start(/Magazines/)];
    reel.seen.forEach(([from], i) => expect(Math.abs(from - told[i]!)).toBeLessThan(0.1));
    expect(Math.abs(reel.name[film === reel.film ? 'wide' : 'tall'] - start(/name BUILDFLUX/))).toBeLessThan(0.05);
  });
  it('one can jump to every project, by the name and the words it has everywhere', () => {
    expect(reel.parts.map(({ slug, name, kind }) => ({ slug, name, kind }))).toEqual(published.map(({ slug, name, kind }) => ({ slug, name, kind })));
  });
});

describe('the two circles of the 08', () => {
  it('do not touch, in the showreel and in the copy of the demo', () => {
    const [between, line] = [0.0235, 0.0235 * 0.62];
    expect(1 - 2 * UPPER.y - 2 * CIRCLE).toBeCloseTo(between, 6);
    expect(between).toBeGreaterThan(line);
    const demo = readdirSync('public/live/margin/assets').filter((f) => /^index-.*\.js$/.test(f));
    expect(demo).toHaveLength(1);
    const [, y, a] = readFileSync(path.join('public/live/margin/assets', demo[0]!), 'utf8').match(/\{x:\.712,y:(\.\d+),a:(\.\d+),/)!.map(Number);
    expect([y, a]).toEqual([UPPER.y, CIRCLE].map((v) => +v.toFixed(6)));
  });
});

describe('nothing moves by itself for more than five seconds', () => {
  it.each(Object.entries(moments))('%s', (_, m) => {
    expect(m.seconds).toBeLessThanOrEqual(5);
    expect(m.to).toBeGreaterThanOrEqual(m.from);
    if (m.to > m.from) expect(m.seconds).toBeGreaterThan(1);
  });
});

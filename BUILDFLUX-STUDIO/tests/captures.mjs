/**
 * Photographs the whole site for inspection: documentation/captures.
 *
 *   BASE=http://localhost:3000 node tests/captures.mjs [part of a name ...]
 *
 * Sizes are emulated. The forms are filled in with fictional people and send nothing.
 */
import { createRequire } from 'node:module';
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const only = process.argv.slice(2);
const OUT = 'documentation/captures';

const WORLDS = '[aria-labelledby="worlds-title"] [data-clear]';
const REEL = '[aria-label="Studio reel"]';
const PROCESS = '[aria-labelledby="process-title"]';
const REVISION = '[aria-labelledby="revision-title"]';
const fill = async (page) => {
  await page.getByLabel('Product animation').check({ force: true });
  await page.getByLabel('Interactive 3D experience').check({ force: true });
  await page.getByLabel('What are you building?').fill('A pocket-size field recorder with a machined body and a single dial.\n\nWe launch in autumn and want people to feel the dial before they hold it.');
  await page.getByLabel('Your name').fill('Robin Example');
  await page.getByLabel('Business email').fill('robin@example.com');
  await page.getByLabel('Company').fill('Example Audio');
  await page.getByLabel('I’m not sure yet').check();
};
const send = async (page) => {
  await fill(page);
  await page.getByRole('button', { name: /email app/ }).click();
};
const world = (name) => async (page) => page.getByRole('button', { name }).click();
const service = (name) => async (page) => page.getByRole('button', { name }).click();

/** [name, what it shows, where, windows below that, preparation] */
const HOME = [
  ['opening', 'The opening', 'body', 0],
  ['transition', 'The sculpture leaves the B and pushes the letters away', 'body', 0.86],
  ['campaign', 'MARGIN, with comments on the metal', 'body', 2.5],
  ['worlds-form', 'The work inside MARGIN: FORM / 03', WORLDS, 0.02],
  ['worlds-mono', 'MONO', WORLDS, 0.02, world(/Show MONO/)],
  ['worlds-offset', 'OFFSET', WORLDS, 0.02, world(/Show OFFSET/)],
  ['reel-line', 'The reel opens between two words', REEL, 0.12],
  ['reel-open', 'The reel, playing', REEL, 1.35],
  ['services', 'Services', '#services', 0.12],
  ['services-3d', 'Another service open', '#services', 0.12, service(/3D product/)],
  ['discover', 'Process: Discover', PROCESS, 0.75],
  ['create', 'Process: Create', PROCESS, 1.45],
  ['refine', 'Process: Refine', PROCESS, 2.35],
  ['deliver', 'Process: Deliver', PROCESS, 3.8],
  ['studio', 'About the studio', '#studio', 0.22],
  ['closing', 'The invitation at the end', 'footer', 0],
  ['name', 'The empty curve', 'footer', 5],
];
const CASE = [
  ['case-opening', 'Case study: opening', 'body', 0],
  ['case-facts', 'What it is and what was done', 'body', 0.92],
  ['case-interface', 'The interface', 'body', 2.35],
  ['case-mark', 'The mark and its one rule', '[aria-label="The MARGIN mark"]', -0.05],
  ['case-places', 'One comment in four places', '[aria-label="One comment in four places"]', 0.45],
  ['case-revision', 'Forty-eight rendered steps between two versions', REVISION, 1.4],
  ['case-compare', 'The comparison', 'figure:has(input[type="range"])', -0.02],
  ['case-phones', 'The product on phones', '[aria-label="MARGIN on a phone"]', -0.05],
  ['case-end', 'Use the live product', '[aria-labelledby="live-title"]', -0.05],
];
const CONTACT = [
  ['contact', 'Start a project', 'body', 0],
  ['contact-brief', 'The brief writes itself on the letterhead', 'form', 0.05, fill],
  ['contact-handover', 'After handing the brief over', '[role="status"]', -0.55, send],
];
const LOST = [['404', 'A page that does not exist', 'body', 0]];

const DESKTOP = { size: [1440, 900], scale: 2 };
const PHONE = { size: [390, 844], scale: 2, touch: true };
const SETS = [
  { folder: 'desktop', ...DESKTOP, pages: { '/': HOME, '/work/margin': CASE, '/contact': CONTACT, '/nowhere': LOST } },
  { folder: 'phone', ...PHONE, pages: { '/': [...HOME, ['menu', 'The menu', 'body', 0, (p) => p.getByRole('button', { name: 'Menu' }).tap()]], '/work/margin': CASE, '/contact': CONTACT, '/nowhere': LOST } },
  ...[[1920, 1080], [1366, 768], [1024, 768], [768, 1024], [430, 932], [375, 812], [320, 568]].map(([w, h]) => ({
    folder: 'other-sizes', prefix: `${w}x${h}-`, size: [w, h], scale: w > 1400 ? 1 : 2, touch: w < 1100,
    pages: { '/': HOME.filter(([n]) => ['opening', 'campaign', 'services', 'deliver', 'name'].includes(n)), '/work/margin': CASE.slice(0, 1), '/contact': CONTACT.slice(0, 1) },
  })),
  { folder: 'without-motion', ...DESKTOP, scale: 1, calm: true, pages: { '/': [['opening', 'The same page for people who prefer less motion', 'body', 0], ['campaign', 'Scenes follow each other', 'body', 1], ['process', 'The process as a storyboard', PROCESS, 0.05]] } },
];

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const jobs = SETS.flatMap((set) => Object.entries(set.pages).map(([url, views]) => ({ set, url, views: views.filter(([n]) => !only.length || only.some((o) => `${set.folder}/${set.prefix ?? ''}${n}`.includes(o))) }))).filter((j) => j.views.length);
const list = {};
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { set, url, views } = job;
    const context = await browser.newContext({ viewport: { width: set.size[0], height: set.size[1] }, deviceScaleFactor: set.scale, isMobile: Boolean(set.touch), hasTouch: Boolean(set.touch), reducedMotion: set.calm ? 'reduce' : 'no-preference' });
    await context.addInitScript(() => { window.buildfluxInsist = true; });
    const page = await context.newPage();
    await page.goto(BASE + url, { waitUntil: 'load' });
    await page.waitForTimeout(url === '/' && !set.calm ? 6500 : 1500);
    await mkdir(path.join(OUT, set.folder), { recursive: true });
    for (const [name, text, selector, below, prepare] of views) {
      const go = () => page.evaluate(([s, k]) => {
        const e = s === 'body' ? document.body : document.querySelector(s);
        scrollTo({ top: e.getBoundingClientRect().top + scrollY + k * innerHeight, behavior: 'instant' });
      }, [selector, below]);
      if (prepare && selector === '[role="status"]') await prepare(page);
      await go().catch(() => {});
      if (prepare && selector !== '[role="status"]') await prepare(page);
      await page.waitForTimeout(set.calm ? 700 : 2600);
      // nothing half open
      await page.waitForFunction(() => !document.getAnimations().some((x) => x instanceof CSSTransition && x.playState === 'running'), null, { timeout: 9000 }).catch(() => {});
      await page.waitForTimeout(500);
      const file = `${set.prefix ?? ''}${name}.webp`;
      await sharp(await page.screenshot()).webp({ quality: 80 }).toFile(path.join(OUT, set.folder, file));
      (list[set.folder] ??= {})[file] = text;
    }
    await context.close();
  }
}));
await browser.close();

if (!only.length) {
  // files of earlier runs that no longer belong to the set
  for (const folder of Object.keys(list)) for (const f of await readdir(path.join(OUT, folder))) if (!list[folder][f]) await rm(path.join(OUT, folder, f));
  const order = SETS.flatMap((s) => Object.values(s.pages).flat().map(([n]) => `${s.folder}/${s.prefix ?? ''}${n}.webp`));
  const title = { desktop: 'Desktop, 1440 × 900', phone: 'Phone, 390 × 844', 'other-sizes': 'Other sizes', 'without-motion': 'Without motion' };
  const lines = Object.keys(title).flatMap((folder) => ['', `## ${title[folder]}`, '', ...order.filter((o) => o.startsWith(`${folder}/`)).map((o) => `- [${list[folder][o.split('/')[1]]}](${o})${folder === 'other-sizes' ? `, ${o.split('/')[1].split('-')[0].replace('x', ' × ')}` : ''}`)]);
  await writeFile(path.join(OUT, 'README.md'), `# Captures\n\nThe production build, photographed in Chromium by \`tests/captures.mjs\`. Screen sizes are emulated, and the people in the form are fictional.\n\nAt a glance: [desktop](overview-desktop.webp), [phone](overview-phone.webp).\n${lines.join('\n')}\n`);
}
console.log(Object.entries(list).map(([f, l]) => `${f}: ${Object.keys(l).length}`).join(', '));

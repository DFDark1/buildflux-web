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
const choose = async (page) => {
  for (const name of ['Navy', 'Sand', 'Lime']) await page.getByRole('radio', { name, exact: true }).check({ force: true });
};
const figure = (n) => `[class*="_figure"] >> nth=${n}`;

/** [name, what it shows, where, preparation]. Something lower than the window is put in its middle, otherwise its top at the top. */
const HOME = [
  ['1-first-screen', 'The first screen', 'main header'],
  ['2-work', 'Recent work', '#work'],
  ['3-vanta', 'VANTA K75 HE comes apart when it is seen', figure(0)],
  ['4-aurel', 'AUREL H1', '#work article >> nth=1'],
  ['5-margin', 'MARGIN, the application in use', '#work article >> nth=2'],
  ['6-showreel', 'Showreel', '#reel'],
  ['7-services', 'Services', '#services'],
  ['8-how-it-works', 'How it works', '#process'],
  ['9-one-person', 'One person, four jobs', '#about'],
  ['10-good-to-know', 'Good to know', '#questions'],
  ['11-end', 'The end of every page', 'footer'],
];
const VANTA = [
  ['vanta-1', 'VANTA K75 HE', 'main'],
  ['vanta-2-switch', 'The switch, cut open', figure(1)],
  ['vanta-3-inside', 'What is inside', figure(2)],
  ['vanta-4-your-own', 'Make your own', '#make-your-own', choose],
  ['vanta-5-compare', 'Blender and browser', 'figure:has(input[type="range"])'],
];
const AUREL = [
  ['aurel-1', 'AUREL H1', 'main'],
  ['aurel-2-leather', 'The leather', 'article figure >> nth=1'],
  ['aurel-3-controls', 'The controls', 'article figure >> nth=2'],
  ['aurel-4-inside', 'One ear cup, taken apart', 'article figure >> nth=4'],
  ['aurel-5-flat', 'Turned flat', 'article figure >> nth=5'],
];
const MARGIN = [
  ['margin-1', 'MARGIN', 'main'],
  ['margin-2-try', 'The demo inside the page', '[aria-labelledby="live-title"]'],
  ['margin-3-comment', 'One comment in four places', '[aria-label="One comment in four places"]'],
  ['margin-4-compare', 'Two versions, one line', 'figure:has(input[type="range"])'],
  ['margin-5-phones', 'The product on phones', '[aria-label="MARGIN on a phone"]'],
];
const SERVICES = Object.fromEntries(['interactive-websites', '3d-product-visualization', 'product-animation', 'digital-experiences'].map((s) => [`/services/${s}`, [[`service-${s}`, `The page of a service: ${s.replaceAll('-', ' ')}`, 'main']]]));
const PORTFOLIO = [
  ['portfolio-1', 'The portfolio for marketplaces, without an address', 'main'],
  ['portfolio-2-end', 'It says where to answer instead', 'footer'],
];
const CONTACT = [
  ['contact-1', 'Start a project', 'main'],
  ['contact-2-brief', 'The brief fills in while somebody writes', 'form', fill],
  ['contact-3-handover', 'After the brief has gone to the email application', '[role="status"]', send],
];
const LOST = [['404', 'A page that does not exist', 'main']];

const DESKTOP = { size: [1440, 900], scale: 2 };
const PHONE = { size: [390, 844], scale: 2, touch: true };
const SETS = [
  { folder: 'desktop', ...DESKTOP, pages: { '/': HOME, '/work/vanta': VANTA, '/work/aurel': AUREL, '/work/margin': MARGIN, ...SERVICES, '/portfolio': PORTFOLIO, '/contact': CONTACT, '/nowhere': LOST } },
  { folder: 'phone', ...PHONE, pages: { '/': [...HOME, ['menu', 'The menu', 'main header', (p) => p.getByRole('button', { name: 'Menu' }).tap()]], '/work/vanta': VANTA, '/work/aurel': AUREL, '/work/margin': MARGIN, ...SERVICES, '/portfolio': PORTFOLIO, '/contact': CONTACT, '/nowhere': LOST } },
  ...[[1920, 1080], [1366, 657], [1024, 768], [768, 1024], [430, 932], [375, 812], [320, 568]].map(([w, h]) => ({
    folder: 'other-sizes', prefix: `${w}x${h}-`, size: [w, h], scale: w > 1400 ? 1 : 2, touch: w < 1100,
    pages: { '/': HOME.filter(([n]) => /^(1|2|4|7|8)-/.test(n)), '/work/vanta': VANTA.slice(0, 1), '/work/aurel': AUREL.slice(0, 1), '/contact': CONTACT.slice(0, 1) },
  })),
  { folder: 'without-motion', ...DESKTOP, scale: 1, calm: true, pages: { '/': HOME.slice(0, 3), '/work/vanta': VANTA.slice(1, 2) } },
];

/** The keyboard moves in rough quality here, because a processor has to draw it. The picture itself is taken in the finest. */
const settle = async (page) => {
  await page.waitForFunction(() => {
    const k = window.buildfluxKeyboard;
    // pictures instead of the live keyboard, or no keyboard on this page
    if (!k) return document.documentElement.dataset.motion === 'off' || !document.querySelector('main [class*="_canvas"]');
    if (!k.place) return true;
    if (!document.querySelector('[data-live]')) return false;
    // the same moment as half a second ago: the animation is over
    const s = k.state;
    const before = window.lastMoment;
    const now = `${s.t} ${s.view?.az}`;
    window.lastMoment = now;
    return now === before && s.t === s.goal && !s.held.length && k.product.paint?.done !== false;
  }, null, { timeout: 25_000, polling: 500 }).catch(() => {});
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const k = window.buildfluxKeyboard;
    if (!k?.place) return;
    k.product.lampLimit = 99;
    k.ratio = innerWidth > 1000 ? 2.5 : 4;
    k.fit();
    k.draw();
  });
  await page.waitForTimeout(500);
  return () => page.evaluate(() => {
    const k = window.buildfluxKeyboard;
    if (!k?.place) return;
    k.product.lampLimit = 5;
    k.ratio = 0.3;
    k.fit();
  });
};

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const jobs = SETS.flatMap((set) => Object.entries(set.pages).map(([url, views]) => ({ set, url, views: views.filter(([n]) => !only.length || only.some((o) => `${set.folder}/${set.prefix ?? ''}${n}`.includes(o))) }))).filter((j) => j.views.length);
const list = {};
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { set, url, views } = job;
    const context = await browser.newContext({ viewport: { width: set.size[0], height: set.size[1] }, deviceScaleFactor: set.scale, isMobile: Boolean(set.touch), hasTouch: Boolean(set.touch), reducedMotion: set.calm ? 'reduce' : 'no-preference' });
    await context.addInitScript(() => { window.buildfluxInsist = 'draft'; });
    const page = await context.newPage();
    await page.goto(BASE + url, { waitUntil: 'load' });
    await page.waitForTimeout(1200);
    await mkdir(path.join(OUT, set.folder), { recursive: true });
    for (const [name, text, where, prepare] of views) {
      if (prepare && where === '[role="status"]') await prepare(page);
      await page.locator(where).first().evaluate((e) => {
        const r = e.getBoundingClientRect();
        const bar = document.querySelector('nav[aria-label="Main"]').offsetHeight;
        const free = innerHeight - bar - r.height;
        const top = e.matches('main, main header') ? 0 : free > 0 ? scrollY + r.top - bar - free / 2 : scrollY + r.top - (e.matches('[class*="_figure"]') ? bar : 0);
        scrollTo({ top, behavior: 'instant' });
      });
      await page.waitForTimeout(700);
      if (prepare && where !== '[role="status"]') await prepare(page);
      await page.waitForTimeout(set.calm ? 500 : 1400);
      const rough = await settle(page);
      const file = `${set.prefix ?? ''}${name}.webp`;
      await sharp(await page.screenshot()).webp({ quality: 80 }).toFile(path.join(OUT, set.folder, file));
      await rough();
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

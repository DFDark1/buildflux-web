/**
 * Browser checks against a running production build.
 *
 *   npm run build && npm start            (in one terminal)
 *   npm run test:e2e [group ...]          (in another; BASE=http://localhost:3000 by default)
 *
 * BASE=https://www.buildflux.dev checks the published site instead.
 *
 * Needs Playwright with Chromium. Every name, address and brief in here is fictional, and nothing
 * leaves the machine: the checks also fail if the page talks to any other host.
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const only = process.argv.slice(2);
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

const VIEWPORTS = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [430, 932], [390, 844], [375, 812], [320, 568]];
const PROJECTS = [['VANTA K75 HE', '/work/vanta'], ['AUREL H1', '/work/aurel'], ['MARGIN', '/work/margin']];
/** what can be ordered, as it is called on the first screen and further down, its own page, and its box on the contact page */
const ORDERS = [
  ['Interactive websites', '/services/interactive-websites', 'Website development'],
  ['3D product visualization', '/services/3d-product-visualization', 'Product visualization'],
  ['Product animation', '/services/product-animation', 'Product animation'],
  ['Digital experiences', '/services/digital-experiences', 'Software demonstration'],
];
const SERVICES = ORDERS.map(([name]) => name);
/** what search engines get */
const PAGES = ['/', ...PROJECTS.map(([, p]) => p), ...ORDERS.map(([, p]) => p), '/contact'];
/** the same work without an address, for marketplaces */
const PORTFOLIO = ['/portfolio', ...PROJECTS.map(([, p]) => p.replace('/work', '/portfolio'))];

const results = [];
const browser = await chromium.launch({ args: GL });

async function open(path, { size = [1440, 900], touch = false, motion = 'no-preference', js = true, init, wait = 700, permissions, chunks, graphics = true } = {}) {
  const context = await browser.newContext({
    viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch, reducedMotion: motion, javaScriptEnabled: js, permissions,
  });
  // This machine draws WebGL on the processor, which the site rightly refuses. Insist, to test the live scenes.
  if (graphics) await context.addInitScript(() => { window.buildfluxInsist = 'draft'; });
  if (init) await context.addInitScript(init);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  // Vercel serves the scripts from /_next/static/immutable/chunks/
  if (chunks) await page.route(/_next\/static\/(immutable\/)?chunks\/.*\.js/, chunks);
  const log = { errors: [], hosts: new Set(), posts: [] };
  page.on('pageerror', (e) => log.errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && log.errors.push(m.text()));
  page.on('response', (r) => r.status() >= 400 && log.errors.push(`${r.status()} ${r.url()}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol.startsWith('http') && u.origin !== new URL(BASE).origin) log.hosts.add(u.host);
    if (r.method() !== 'GET') log.posts.push(r.url());
  });
  await page.goto(BASE + path, { waitUntil: chunks ? 'commit' : 'load' });
  await page.waitForTimeout(wait);
  return { page, context, log };
}
/** Brings something to the middle of the window, or its top to the top if it is higher than that. */
const bring = async (page, target, wait = 500) => {
  await (typeof target === 'string' ? page.locator(target).first() : target).evaluate((e) => {
    const r = e.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top - Math.max(0, (innerHeight - r.height) / 2), behavior: 'instant' });
  });
  await page.waitForTimeout(wait);
};
/** What the live keyboard is doing: second of the film, keys that are down, colour. */
const keys = (page) => page.evaluate(() => window.buildfluxKeyboard?.state);
/** The picture that has this button in it. */
const figure = (page, button) => page.getByRole('button', { name: button, exact: true }).locator('xpath=ancestor::*[contains(@class, "_figure")][1]');
const to = (page, y) => page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y);
const overflow = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

/** Opens the showreel large: it has to run from where the small one is, fill the window, and have its buttons inside it. */
const watchLarge = async (page, file) => {
  const button = page.getByRole('button', { name: 'Watch it large' });
  await bring(page, button);
  const small = page.locator('main video[loop]').filter({ visible: true }).last();
  await until(() => small.evaluate((v) => !v.paused && v.currentTime > 0.5), 'the film on the page does not run');
  const at = await small.evaluate((v) => v.currentTime);
  await button.click();
  const film = page.locator('dialog[open] video');
  await until(() => film.evaluate((v) => !v.paused && v.readyState > 2), 'the large film does not start');
  const a = await film.evaluate((v) => v.currentTime);
  await until(async () => (await film.evaluate((v) => v.currentTime)) > a + 0.3, 'the large film stands still');
  const { src, on, of } = await film.evaluate((v) => ({ src: v.currentSrc.split('?')[0], on: v.currentTime, of: v.duration }));
  is(src.endsWith(file), `it shows ${src}`);
  // the film on the page begins with AUREL, which comes after 13.17 seconds in the large one
  const ahead = (on - 13.17 - at + 2 * of) % of;
  is(ahead < 6, `it does not go on where the small one was: ${at.toFixed(1)} there, ${on.toFixed(1)} here`);
  const box = await page.evaluate(() => ['', ' video', ' button'].map((q) => { const r = document.querySelector(`dialog[open]${q}`).getBoundingClientRect(); return [r.left, r.top, innerWidth - r.right, innerHeight - r.bottom].map(Math.round); }));
  same(box[0].join(), '0,0,0,0', 'distance of the player from the edges of the window');
  is(box.flat().every((d) => d >= 0), `film or button outside the window: ${JSON.stringify(box)}`);
  is(await film.evaluate((v) => v.controls && v.querySelector('track') !== null), 'no controls or no text description');
  await page.getByRole('button', { name: 'Close', exact: true }).click();
  await until(async () => (await page.locator('dialog[open], dialog video').count()) === 0, 'the player stays open, or its film goes on loading');
  await until(() => small.evaluate((v) => !v.paused), 'the film on the page does not go on');
};

function suite(group) {
  return async (name, fn) => {
    try {
      const note = await fn();
      results.push({ group, name, ok: true, note: typeof note === 'string' ? note : undefined });
    } catch (e) {
      results.push({ group, name, ok: false, note: String(e.message ?? e).split('\n')[0].slice(0, 220) });
    }
  };
}
const is = (value, message) => {
  if (!value) throw new Error(message);
};
/**
 * Asks again until the answer is yes. This machine can be busy, and a visitor would not mind 200 ms
 * either. The live scenes are drawn by the processor here, so an animation of five seconds can take
 * three times as long as on a graphics card.
 */
const until = async (ask, message) => {
  for (let i = 0; i < 130; i++) {
    if (await ask()) return;
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(message);
};
const same = (a, b, message) => is(a === b, `${message}: ${JSON.stringify(a)} instead of ${JSON.stringify(b)}`);

const groups = {
  async routes(check) {
    const get = (p, o) => fetch(BASE + p, { redirect: 'manual', ...o });
    for (const p of [...PAGES, ...PORTFOLIO]) await check(`${p} answers`, async () => same((await get(p)).status, 200, 'status'));
    for (const p of ['/work/nothing', '/services/nothing', '/portfolio/nothing', '/nowhere']) await check(`${p} does not exist`, async () => same((await get(p)).status, 404, 'status'));
    for (const name of ['work', 'services'])
      await check(`/${name} leads to that part of the home page`, async () => {
        const r = await get(`/${name}`);
        is([307, 308].includes(r.status) && r.headers.get('location').endsWith(`/#${name}`), `went to ${r.headers.get('location')}`);
      });
    await check('the live MARGIN build is served', async () => same((await get('/live/margin/index.html')).status, 200, 'status'));
    await check('sitemap lists the public pages', async () => {
      const x = await (await get('/sitemap.xml')).text();
      same((x.match(/<loc>/g) ?? []).length, PAGES.length, 'entries');
    });
    await check('search engines stay out until the site has its domain, then they get the sitemap', async () => {
      const [robots, sitemap, home] = await Promise.all(['/robots.txt', '/sitemap.xml', '/'].map(async (p) => (await get(p)).text()));
      const domain = !sitemap.includes('<loc>http://localhost');
      same(/<meta name="robots" content="noindex/.test(home), !domain, 'noindex');
      is(domain ? /^Allow: \/\s*$/m.test(robots) && /^Sitemap: https:/m.test(robots) : /^Disallow: \/\s*$/m.test(robots), `robots.txt: ${JSON.stringify(robots)}`);
    });
    await check('each page has its own title, description and share picture', async () => {
      const seen = new Set();
      for (const p of PAGES) {
        const h = await (await get(p)).text();
        const title = h.match(/<title>([^<]+)/)?.[1];
        const description = h.match(/name="description" content="([^"]+)/)?.[1];
        const image = h.match(/property="og:image" content="([^"]+)/)?.[1];
        is(title && description && image, `${p} is missing something`);
        same((await fetch(BASE + new URL(image).pathname)).status, 200, `${p} share picture`);
        seen.add(title).add(description);
      }
      same(seen.size, PAGES.length * 2, 'different texts');
    });
    await check('the server route refuses while it is not set up', async () => {
      const r = await get('/api/inquiry', { method: 'POST', body: '{}', headers: { 'content-type': 'application/json' } });
      same(r.status, 503, 'status');
      same((await r.json()).ok, false, 'ok');
    });
  },

  async links(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    const found = new Map();
    for (const p of [...PAGES, ...PORTFOLIO, '/nowhere']) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      for (const href of await page.$$eval('a[href]', (a) => a.map((x) => x.href))) if (!found.has(href)) found.set(href, p);
    }
    await check('every link leads somewhere', async () => {
      const bad = [];
      for (const [href, from] of found) {
        if (href.startsWith('mailto:')) {
          if (!href.startsWith('mailto:buildfluxwebs@gmail.com')) bad.push(href);
          continue;
        }
        const u = new URL(href);
        // a jump within the page it stands on
        if (u.hash === '#main') continue;
        if ((await fetch(u)).status !== 200) bad.push(`${href} on ${from}`);
        else if (u.hash && u.hash !== '#demo' && u.hash !== '#top') {
          await page.goto(href, { waitUntil: 'load' });
          if (!(await page.$(u.hash))) bad.push(`${href}: no such place`);
        }
      }
      is(!bad.length, bad.join(', '));
      return `${found.size} links`;
    });
    await check('no empty links', async () => is(![...found.keys()].some((h) => h.endsWith('#') || h.startsWith('javascript:')), 'found one'));
    await context.close();
  },

  /** BuildFlux is one person, so no page says "we", also where only machines and screen readers look. And none is about "I, I, I": six times on a page is the most. */
  async person(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const p of [...PAGES, ...PORTFOLIO, '/nowhere'])
      await check(`${p} is told by one person`, async () => {
        await page.goto(BASE + p, { waitUntil: 'load' });
        const text = await page.evaluate(() => {
          const heard = [...document.querySelectorAll('[alt], [aria-label], [title], [placeholder]')].flatMap((e) => ['alt', 'aria-label', 'title', 'placeholder'].map((a) => e.getAttribute(a)));
          const told = [...document.querySelectorAll('meta[content]')].map((m) => m.content);
          return [document.title, document.body.innerText, ...heard, ...told, ...[...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent)].filter(Boolean).join('\n');
        });
        const group = text.match(/.{0,40}\b(we|us|our|ours|ourselves|we’(re|ll|ve))\b.{0,40}/gi);
        is(!group, group?.join(' | '));
        const own = text.match(/.{0,30}\b(I|[Mm]e|[Mm]y|myself)\b.{0,30}/g) ?? [];
        is(own.length <= 6, `${own.length} times: ${own.join(' | ')}`);
        return `${own.length} times I, me or my`;
      });
    await check('what the form answers is told by one person as well', async () => {
      await page.goto(`${BASE}/contact`, { waitUntil: 'load' });
      await page.getByRole('button', { name: /email app/ }).click();
      const text = await page.locator('main').innerText();
      is(/Tell me about the project/.test(text) && /Add your name/.test(text) && !/\b(we|us|our)\b/i.test(text), text.match(/.{0,30}\b(we|us|our)\b.{0,30}/i)?.[0] ?? 'other messages');
    });
    await context.close();
  },

  /** What somebody has to understand without looking for it. */
  async clear(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const [w, h] of [[1920, 940], [1440, 900], [1366, 657], [1024, 768], [768, 1024], [390, 844], [390, 664], [360, 640]])
      await check(`the first screen says who, what and where to go at ${w} × ${h}`, async () => {
        await page.setViewportSize({ width: w, height: h });
        await to(page, 0);
        await page.waitForTimeout(150);
        const inside = async (l, what) => {
          const b = await l.boundingBox();
          is(b && b.y >= 0 && b.y + b.height <= h && b.x >= 0 && b.x + b.width <= w, `${what} is not on the first screen`);
        };
        await inside(page.getByRole('heading', { level: 1, name: 'I make products move.' }), 'the headline');
        await inside(page.getByText('BuildFlux is one person, designing and building interactive websites, 3D product visuals and product films.'), 'who it is and what they do');
        for (const t of SERVICES) await inside(page.locator('main header').getByRole('link', { name: t }), t);
        const bar = page.getByRole('navigation', { name: 'Main' });
        await inside(w < 860 ? bar.getByRole('button', { name: 'Menu' }) : bar.getByRole('link', { name: 'Start a project' }), 'the way to an order');
      });
    await page.setViewportSize({ width: 1440, height: 900 });
    await check('every section has a plain name, in this order', async () => {
      const names = await page.$$eval('main h2', (h) => h.map((e) => e.textContent));
      same(names.join(), 'Recent work,Showreel,Services,How it works,One person,Good to know', 'headings');
    });
    await check('the work begins right after the first screen, and what can be ordered within six more', async () => {
      const at = await page.evaluate(() => ['work', 'services'].map((id) => document.getElementById(id).getBoundingClientRect().top + scrollY).concat(document.documentElement.scrollHeight).map((y) => +(y / innerHeight).toFixed(1)));
      is(at[0] <= 1 && at[1] <= 7 && at[2] <= 14, `work, services and end at ${at.join(', ')} screens`);
      return `services after ${at[1]} screens, end after ${at[2]}`;
    });
    await check('every project says that it is an own concept', async () => {
      is(await page.getByText(/^Three concept projects.*The brands are invented\./).isVisible(), 'not said at the work');
      for (const [, p] of PROJECTS) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        is(await page.getByText('Self-initiated concept project, 2026. The brand and the product are invented.').isVisible(), `not said on ${p}`);
      }
    });
    await check('no heading runs into the words beside it, in any window', async () => {
      await page.goto(BASE, { waitUntil: 'load' });
      for (const w of [2560, 1905, 1440, 1280, 1100, 1000, 860, 700, 390, 320]) {
        await page.setViewportSize({ width: w, height: 900 });
        await page.waitForTimeout(80);
        const near = await page.$$eval('main h2', (all) => all.flatMap((h) => {
          const box = h.closest('[class*="_intro"], [class*="_head"]');
          const words = box?.querySelector(':scope > p');
          if (!words) return [];
          const range = document.createRange();
          range.selectNodeContents(h.parentElement.matches('[class*="_title"]') ? h.parentElement : h);
          const [a, b] = [range.getBoundingClientRect(), words.getBoundingClientRect()];
          return b.top < a.bottom - 14 && b.bottom > a.top + 14 && b.left < a.right + 24 ? [`${h.textContent}: ${Math.round(b.left - a.right)} px`] : a.right > innerWidth ? [`${h.textContent} leaves the window`] : [];
        }));
        is(!near.length, `at ${w}: ${near.join(', ')}`);
      }
      await page.setViewportSize({ width: 1440, height: 900 });
    });
    await check('no page holds the visitor: nothing is pinned but the bar at the top', async () => {
      for (const p of PAGES.filter((x) => x !== '/contact')) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        const stuck = await page.$$eval('main *, footer *', (all) => all.filter((e) => /sticky|fixed/.test(getComputedStyle(e).position) && !e.closest('dialog')).map((e) => e.className));
        is(!stuck.length, `${p}: ${stuck.join()}`);
      }
    });
    await context.close();
  },

  /** The first screen: the name, who that is, and a picture of each of the four things that can be ordered. */
  async hero(check) {
    const { page, context, log } = await open('/');
    const spots = () => page.$$eval('main header svg, main header h1, main header p, main header li', (all) => all.filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round).join(' '); }).join(' | '));
    await check('nothing on it moves or jumps while the page wakes up', async () => {
      const before = await spots();
      await page.waitForTimeout(2500);
      same(await spots(), before, 'positions');
      same(await page.locator('main header canvas, main header video').count(), 0, 'live pictures');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  async home(check) {
    const { page, context, log } = await open('/');
    const apart = () => figure(page, /^(Take it apart|Put it together)$/);
    await check('VANTA comes apart once, when it is seen, and its button puts it together', async () => {
      await bring(page, '#work [class*="_figure"]');
      await page.waitForSelector('#work [data-live] canvas', { timeout: 20_000 });
      await until(async () => (await keys(page)).t > 20.9, 'it stays closed');
      const button = page.getByRole('button', { name: 'Put it together' });
      await button.click();
      await until(async () => (await keys(page)).t < 17.3, 'it stays open');
      await page.getByRole('button', { name: 'Take it apart' }).click();
      await until(async () => (await keys(page)).t > 20.9, 'it does not open again');
      await page.waitForTimeout(400);
      is((await keys(page)).t > 20.9, 'it moves again by itself');
    });
    await check('there is one live keyboard, wherever the visitor is', async () => {
      same(await page.locator('[data-live]').count(), 1, 'live pictures');
      is(await page.locator('#work [data-live]').count(), 'it is not in the work');
      is(apart, '');
    });
    await check('it is put away when nobody looks', async () => {
      await bring(page, '#services');
      await page.waitForTimeout(2700);
      same(await page.evaluate(() => document.querySelector('#work [data-live]') === null || document.querySelector('#work canvas').width <= 1), true, 'still drawing');
    });
    await check('back at the work it is there again, as it was left', async () => {
      await bring(page, '#work [class*="_figure"]');
      await until(async () => (await page.locator('#work [data-live] canvas').count()) === 1 && (await keys(page)).t > 20.9, 'not back');
      same(await page.locator('#work canvas').count(), 1, 'a picture of it lies on top');
      await page.getByRole('button', { name: 'Put it together' }).click();
      await until(async () => (await keys(page)).t < 17.3, 'its button does nothing');
    });
    await check('MARGIN shows itself in use, and can be paused', async () => {
      await bring(page, '#work [class*="_window"]');
      const v = page.locator('#work video');
      await until(() => v.evaluate((e) => !e.paused && e.currentTime > 0), 'it does not play');
      await page.locator('#work').getByRole('button', { name: 'Pause' }).click();
      await until(() => v.evaluate((e) => e.paused), 'still playing');
      is(await page.locator('#work').getByRole('button', { name: 'Play' }).isVisible(), 'no way to go on');
    });
    await check('every project opens from its button', async () => {
      for (const [name, path] of PROJECTS) same(await page.getByRole('link', { name: `See the project ${name}` }).getAttribute('href'), path, name);
      is(/index\.html$/.test(await page.locator('#work').getByRole('link', { name: /Try the demo/ }).getAttribute('href')), 'no demo');
      same(await page.locator('#work').getByRole('link', { name: /^Make your own/ }).getAttribute('href'), '/work/vanta#make-your-own', 'configurator');
    });
    await check('the showreel plays, pauses and opens large', async () => {
      await bring(page, '#reel video, #reel picture');
      await until(() => page.locator('#reel video').first().evaluate((v) => !v.paused), 'it does not play');
      await page.locator('#reel').getByRole('button', { name: 'Pause' }).click();
      await until(() => page.locator('#reel video').first().evaluate((v) => v.paused), 'still playing');
      await page.locator('#reel').getByRole('button', { name: 'Play' }).click();
      await watchLarge(page, '/video/reel.mp4');
      await page.getByRole('button', { name: 'Watch it large' }).click();
      await page.keyboard.press('Escape');
      await until(async () => (await page.locator('dialog[open], dialog video').count()) === 0, 'Escape does not close it');
    });
    await check('the showreel says which project is seen, and one can jump to each of them', async () => {
      await bring(page, '#reel video, #reel picture');
      const part = (name) => page.locator('#reel').getByRole('button', { name: new RegExp(`^${name}`) });
      const seen = () => page.locator('#reel [aria-current]').allInnerTexts();
      for (const [name, from, to] of [['MARGIN', 18.4, 24.3], ['VANTA K75 HE', 0, 9.3], ['AUREL H1', 13.1, 18.4]]) {
        await part(name).click();
        await until(async () => { const s = await seen(); return s.length === 1 && s[0].startsWith(name); }, `${name} is not marked`);
        const at = await page.locator('#reel video').first().evaluate((v) => (316 / 24 + v.currentTime) % v.duration);
        is(at >= from && at < to, `${name} leads to second ${at.toFixed(1)}`);
      }
    });
    await check('who does it is said in large letters: one person, four jobs', async () => {
      const about = page.locator('#about');
      is((await about.getByRole('heading', { name: 'One person', exact: true }).isVisible()) && (await about.getByText('BuildFlux is not an agency.').isVisible()), 'not said');
      for (const t of ['Designer', '3D artist', 'Animator', 'Developer']) is((await about.getByText(t, { exact: true }).evaluate((e) => parseFloat(getComputedStyle(e).fontSize))) >= 32, `${t} is small`);
    });
    await check('the end of the page says how it begins', async () => {
      const end = page.getByRole('contentinfo');
      for (const t of ['Tell me what you’re building', 'Get an offer in writing', 'Decide']) is(await end.getByText(t, { exact: true }).isVisible(), `${t} is missing`);
    });
    await check('no film runs on without a way to stop it', async () => {
      const bad = await page.$$eval('main video[loop]', (all) => all.filter((v) => !v.closest('dialog') && ![...v.closest('section, article').querySelectorAll('button')].some((b) => /^(Pause|Play)$/.test(b.textContent))).map((v) => v.src));
      is(!bad.length, bad.join());
      is(await page.$$eval('main video:not([loop])', (all) => all.filter((v) => !v.closest('dialog')).every((v) => !(v.duration > 5))), 'a film without controls is longer than five seconds');
    });
    await check('all four services are open to read, with what one gets and what is needed, and each with a way to ask', async () => {
      await bring(page, '#services');
      for (const t of SERVICES) is(await page.getByRole('heading', { name: t }).isVisible(), `${t} hidden`);
      for (const t of ['WebGL development', 'Hard-surface modeling', 'Launch films', 'Interactive product demos']) is(await page.getByText(t, { exact: true }).isVisible(), `${t} hidden`);
      same(await page.locator('#services').getByRole('link', { name: /Ask about this/ }).count(), 4, 'links');
      for (const t of ['You get', 'You send']) same(await page.locator('#services').getByText(t, { exact: true }).count(), 4, t);
      for (const [name, path] of ORDERS) same(await page.locator('#services').getByRole('link', { name: new RegExp(`More about this.*${name}`) }).getAttribute('href'), path, name);
    });
    await check('on a computer every project says what was done, beside the product', async () => {
      for (const t of ['Real-time 3D', 'Moving joints', 'Interface design']) is(await page.locator('#work').getByText(t, { exact: true }).isVisible(), `${t} hidden`);
    });
    await check('the usual questions are answered without a click', async () => {
      for (const t of ['Who does the work?', 'Can one person do all of that?', 'Are there any calls?', 'What does it cost?', 'Why are the brands invented?']) is(await page.locator('#questions').getByText(t).isVisible(), `${t} hidden`);
      same(await page.locator('#questions dt').count(), await page.locator('#questions dd').count(), 'answers');
    });
    await check('the four steps are there without scrolling through them', async () => {
      await bring(page, '#process');
      for (const t of ['Discover', 'Create', 'Refine', 'Deliver']) {
        const b = await page.getByRole('heading', { name: new RegExp(t) }).boundingBox();
        is(b.y > 0 && b.y < 900, `${t} is not on the same screen`);
      }
    });
    await check('the bar marks where the visitor is', async () => {
      const bar = page.getByRole('navigation', { name: 'Main' });
      for (const [id, name] of [['work', 'Work'], ['services', 'Services'], ['process', 'How it works'], ['about', 'About']]) {
        await bar.getByRole('link', { name, exact: true }).click();
        await until(async () => (await bar.locator('[aria-current]').allInnerTexts()).join() === name, `${name} is not marked`);
        await until(() => page.evaluate((i) => { const t = document.querySelector(`#${i} h2`).getBoundingClientRect().top; return t > 60 && t < innerHeight * 0.6; }, id), `${name} is not on screen`);
      }
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  async history(check) {
    const { page, context, log } = await open('/', { wait: 1400 });
    let left = 0;
    await check('from the work into a project', async () => {
      await bring(page, page.getByRole('link', { name: 'See the project MARGIN' }));
      // where the page really is when it is left: Playwright may scroll a little to reach the link
      await page.exposeFunction('leaving', (y) => (left = y));
      await page.evaluate(() => addEventListener('click', () => window.leaving(scrollY), { capture: true, once: true }));
      await page.getByRole('link', { name: 'See the project MARGIN' }).click();
      await page.waitForURL('**/work/margin');
      await page.waitForTimeout(700);
      same(await page.evaluate(() => Math.round(scrollY)), 0, 'scroll');
      is(await page.getByRole('heading', { level: 1, name: 'MARGIN' }).isVisible(), 'no title');
    });
    await check('Back restores the page and the position', async () => {
      await to(page, 3000);
      await page.waitForTimeout(400);
      await page.goBack();
      await page.waitForURL(BASE + '/');
      await page.waitForTimeout(900);
      const y = await page.evaluate(() => scrollY);
      is(left > 1000 && Math.abs(y - left) < 3, `left at ${left}, came back to ${y}`);
      return `at ${Math.round(y)} px`;
    });
    await check('Forward goes back in, where it was left', async () => {
      await page.goForward();
      await page.waitForURL('**/work/margin');
      await page.waitForTimeout(900);
      const y = await page.evaluate(() => scrollY);
      is(Math.abs(y - 3000) < 6, `at ${y}`);
    });
    await check('a reload keeps the page', async () => {
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(600);
      is(await page.getByRole('heading', { level: 1, name: 'MARGIN' }).count(), 'gone');
    });
    await check('the way back to the work is at the top of every project', async () => {
      await to(page, 0);
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Work' }).click();
      await page.waitForURL('**/#work');
      await until(async () => { const b = await page.getByRole('heading', { name: 'Recent work', exact: true }).boundingBox(); return b && b.y > 60 && b.y < 500; }, 'not at the work');
    });
    await check('a service link arrives with its box ticked', async () => {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      await page.locator('#services').getByRole('link', { name: /Ask about this.*Interactive websites/ }).click();
      await page.waitForURL('**/contact?service=websites');
      await until(() => page.getByLabel('Website development').isChecked(), 'not ticked');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  /** The page of each service: what it is, what one gets, examples, and the way to an order. */
  async services(check) {
    const { page, context, log } = await open('/');
    for (const [name, path, box] of ORDERS) {
      await check(`${name} has a page that says what it is and shows it`, async () => {
        await page.locator('#services').getByRole('link', { name: new RegExp(`More about this.*${name}`) }).click();
        await page.waitForURL(`**${path}`);
        await until(() => page.getByRole('heading', { level: 1, name }).isVisible(), 'no title');
        same(await page.evaluate(() => Math.round(scrollY)), 0, 'scroll');
        for (const t of ['You get', 'You send']) is(await page.locator('article header').getByText(t, { exact: true }).isVisible(), `${t} is missing`);
        const first = await page.locator('main [class*="_first"]').boundingBox();
        is(first.y < 520 && first.height > 300, `the first picture begins at ${Math.round(first.y)}`);
        same(await page.locator('[aria-labelledby="order-title"] a').count(), 3, 'other services');
        is((await page.locator('main a[href^="/work/"]').count()) >= 1, 'no project');
      });
      await check(`${name} can be asked for from there, with its box ticked`, async () => {
        await page.locator('article header').getByRole('link', { name: 'Ask about this' }).click();
        await page.waitForURL('**/contact?service=*');
        await until(() => page.getByLabel(box, { exact: true }).isChecked(), 'not ticked');
        await page.evaluate(() => sessionStorage.clear());
        await page.goto(`${BASE}/`, { waitUntil: 'load' });
      });
    }
    await check('the first example of two of them is the live keyboard, and it works', async () => {
      await page.goto(`${BASE}/services/interactive-websites`, { waitUntil: 'load' });
      await page.waitForSelector('main [data-live] canvas', { timeout: 20_000 });
      await page.getByRole('radio', { name: 'Cobalt' }).check({ force: true });
      await until(async () => (await keys(page)).worn === 'graphite-cobalt-orange', 'the colour does not change');
      await page.goto(`${BASE}/services/product-animation`, { waitUntil: 'load' });
      await until(async () => (await keys(page))?.t === 21, 'it does not come apart');
    });
    await check('the showreel can be watched large from there as well', async () => {
      await page.goto(`${BASE}/services/product-animation`, { waitUntil: 'load' });
      await watchLarge(page, '/video/reel.mp4');
    });
    await check('the comparison and the demo work there as they do on the project pages', async () => {
      await page.goto(`${BASE}/services/interactive-websites`, { waitUntil: 'load' });
      const line = page.getByRole('slider');
      await line.focus();
      await page.waitForTimeout(300);
      const a = +(await line.inputValue());
      for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
      same(+(await line.inputValue()), a + 5, 'value');
      await page.goto(`${BASE}/services/digital-experiences`, { waitUntil: 'load' });
      await bring(page, '[aria-labelledby="live-title"]');
      await page.getByRole('button', { name: 'Start the demo' }).click();
      await page.frameLocator('iframe').getByRole('button', { name: /Approve/ }).first().waitFor({ timeout: 12_000 });
    });
    await check('every project leads back to what can be ordered', async () => {
      for (const [, p] of PROJECTS) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        const links = await page.locator('[aria-labelledby="order-title"] a').evaluateAll((all) => all.map((a) => a.getAttribute('href')));
        same([...links].sort().join(), ORDERS.map(([, path]) => path).sort().join(), p);
        const first = { '/work/vanta': 'product-animation', '/work/aurel': '3d-product-visualization', '/work/margin': 'digital-experiences' }[p];
        is(links[0].endsWith(first), `${p} begins with ${links[0]}`);
      }
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  /**
   * The link for marketplaces, which do not allow contact details before there is a contract. Whoever
   * begins at /portfolio must not find any, wherever the links lead.
   */
  async portfolio(check) {
    const REACHED = /mailto:|tel:|https?:\/\/(wa\.me|t\.me|calendly)|[\w.+-]+@[\w-]+\.\w{2,}|buildfluxwebs|gmail|start a project/i;
    const { page, context, log } = await open('/portfolio', { motion: 'reduce' });
    const [seen, queue] = [new Set(['/portfolio']), ['/portfolio']];
    await check('all links from there stay there, and no page names an address or has a form', async () => {
      for (let p = queue.shift(); p; p = queue.shift()) {
        const html = await (await fetch(BASE + p)).text();
        is(!REACHED.test(html), `${p}: ${html.match(REACHED)?.[0]} in the source`);
        await page.goto(BASE + p, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const text = await page.evaluate(() => document.body.innerText + [...document.querySelectorAll('[aria-label], [title], [alt]')].map((e) => ['aria-label', 'title', 'alt'].map((a) => e.getAttribute(a)).join(' ')).join(' '));
        is(!REACHED.test(text), `${p}: ${text.match(REACHED)?.[0]} on the page`);
        if (p.startsWith('/portfolio')) same(await page.locator('form, input:not([type="range"], [type="radio"]), textarea').count(), 0, `fields on ${p}`);
        for (const href of await page.$$eval('a[href], iframe[src]', (all) => all.map((a) => a.href ?? a.src))) {
          const u = new URL(href);
          is(u.origin === new URL(BASE).origin && /^\/(portfolio(\/|$)|live\/margin\/)/.test(u.pathname), `${p} leads to ${href}`);
          if (seen.has(u.pathname)) continue;
          seen.add(u.pathname);
          queue.push(u.pathname);
        }
      }
      for (const p of PORTFOLIO) is(seen.has(p), `${p} was not found`);
      return [...seen].join(', ');
    });
    await check('it says where to answer', async () => {
      for (const p of PORTFOLIO) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        is(await page.getByRole('contentinfo').getByText('Write to me on the platform where you found this page.').isVisible(), `not on ${p}`);
      }
    });
    await check('search engines are asked to leave it out, and the sitemap does not have it', async () => {
      for (const p of PORTFOLIO) is(/<meta name="robots" content="noindex/.test(await (await fetch(BASE + p)).text()), `${p} can be indexed`);
      is(!(await (await fetch(`${BASE}/sitemap.xml`)).text()).includes('/portfolio'), 'it is in the sitemap');
    });
    await check('its bar and its pictures lead to its own sections', async () => {
      await page.goto(`${BASE}/portfolio`, { waitUntil: 'load' });
      const bar = page.getByRole('navigation', { name: 'Main' });
      for (const [name, id] of [['Work', 'work'], ['Showreel', 'reel'], ['Services', 'services'], ['How it works', 'process']]) {
        await bar.getByRole('link', { name, exact: true }).click();
        await until(() => page.evaluate((i) => Math.abs(document.getElementById(i).getBoundingClientRect().top) < 2 || i === 'process', id), `${name} does not lead there`);
        same(new URL(page.url()).pathname, '/portfolio', 'page');
      }
      await to(page, 0);
      await page.locator('main header').getByRole('link', { name: 'Product animation' }).click();
      await until(async () => { const b = await page.locator('#animation').boundingBox(); return b.y >= 68 && b.y < 400; }, 'the picture leads nowhere');
    });
    await check('from project to project one stays inside', async () => {
      await page.getByRole('link', { name: 'See the project VANTA K75 HE' }).click();
      await page.waitForURL('**/portfolio/vanta');
      await page.getByRole('link', { name: /^Next project/ }).click();
      await page.waitForURL('**/portfolio/aurel');
      await page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Work' }).click();
      await page.waitForURL('**/portfolio#work');
    });
    await context.close();
    const phone = await open('/portfolio', { size: [390, 844], touch: true, motion: 'reduce' });
    await check('its menu on a phone names no address either', async () => {
      await phone.page.getByRole('button', { name: 'Menu' }).tap();
      const text = await phone.page.getByRole('dialog', { name: 'Menu' }).innerText();
      is(!REACHED.test(text) && /Showreel/.test(text), text.replace(/\n+/g, ', '));
    });
    await check('no errors, no other hosts', async () => {
      const errors = [...log.errors, ...phone.log.errors];
      is(!errors.length, errors.join(' | '));
      is(!log.hosts.size && !phone.log.hosts.size, [...log.hosts, ...phone.log.hosts].join());
    });
    await phone.context.close();
  },

  async margin(check) {
    const { page, context, log } = await open('/work/margin', { wait: 1200 });
    await check('the demo is one click away', async () => same(await page.locator('article header').getByRole('link', { name: /Try the demo/ }).getAttribute('href'), '/live/margin/index.html', 'link'));
    await check('the model turns and the pin stays on it', async () => {
      await bring(page, page.getByRole('button', { name: 'Turn it' }));
      const pin = () => page.$eval('[class*="modelPin"]', (e) => e.style.transform);
      await page.waitForFunction(() => document.querySelector('[class*="modelPin"]').style.transform, null, { timeout: 8000 });
      const a = await pin();
      await page.getByRole('button', { name: 'Turn it' }).click();
      await until(async () => a !== (await pin()), 'the pin did not move');
    });
    await check('the pin stays on the model when the window changes', async () => {
      // where the pin is, as a share of the model's width
      const share = () => page.evaluate(() => { const [p, m] = ['[class*="modelPin"]', '[class*="_stage"]'].map((q) => document.querySelector(q).getBoundingClientRect()); return (p.left - m.left) / m.width; });
      // "Turn it" was pressed before this: wait until the model rests
      let last = NaN;
      await until(async () => { const x = last; await page.waitForTimeout(700); last = await share(); return Math.abs(last - x) < 0.001; }, 'the model keeps turning');
      const before = last;
      const near = async () => Math.abs((await share()) - before) < 0.12;
      await page.setViewportSize({ width: 1024, height: 768 });
      await until(near, 'the model rests, and the pin stays behind');
      await to(page, 0);
      await page.waitForTimeout(400);
      await page.setViewportSize({ width: 390, height: 844 });
      await until(near, 'the model is out of sight, and the pin stays behind');
      same(await overflow(page), 0, 'sideways overflow');
    });
    await page.setViewportSize({ width: 1440, height: 900 });
    await check('the comparison works from the keyboard and with the pointer', async () => {
      const line = page.getByRole('slider', { name: /Compare Version 01/ });
      await line.focus();
      await page.waitForTimeout(300);
      const a = +(await line.inputValue());
      for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
      same(+(await line.inputValue()), a + 6, 'value');
      is(/% Version 01/.test(await line.getAttribute('aria-valuetext')), 'no spoken value');
      const box = await line.boundingBox();
      await page.mouse.click(box.x + box.width * 0.25, box.y + box.height / 2);
      is(Math.abs(+(await line.inputValue()) - 25) <= 1, `at ${await line.inputValue()}`);
    });
    await check('the program starts inside the page', async () => {
      await bring(page, '[aria-labelledby="live-title"]');
      await page.getByRole('button', { name: 'Start the demo' }).click();
      const app = page.frameLocator('iframe');
      await app.getByRole('button', { name: /Approve/ }).first().waitFor({ timeout: 12_000 });
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  /** The keyboard's own page: four pictures, and what the visitor can do in them. */
  async vanta(check) {
    const { page, context, log } = await open('/work/vanta');
    const time = async () => (await keys(page))?.t ?? -1;
    await check('it opens with the keyboard in full light', async () => {
      await page.waitForSelector('main [data-live] canvas', { timeout: 20_000 });
      same(await time(), 6.75, 'second');
      same((await page.getByRole('heading', { level: 1 }).innerText()).trim(), 'VANTA K75 HE', 'name');
      is(await page.getByText('it can type along with you').isVisible(), 'nobody says that it can be used');
    });
    await check('it is switched on from the dark, on request', async () => {
      await page.getByRole('button', { name: 'Switch it on' }).click();
      await until(async () => (await time()) < 5, 'it does not start');
      await until(async () => (await time()) === 6.75, 'it does not arrive');
    });
    await check('it types along', async () => {
      await page.keyboard.down('KeyB');
      await until(async () => (await keys(page)).held.join() === 'B', 'not held');
      await page.keyboard.up('KeyB');
      await until(async () => (await keys(page)).held.length === 0, 'still held');
    });
    await check('its keys give way under the mouse', async () => {
      const box = await figure(page, 'Switch it on').boundingBox();
      const seen = new Set();
      for (let i = 0; i <= 24; i++) {
        // along the board, from the upper left to the lower right
        await page.mouse.move(box.x + box.width * (0.24 + 0.022 * i), box.y + box.height * (0.42 + 0.009 * i));
        await page.waitForTimeout(30);
        (await keys(page)).held.forEach((k) => seen.add(k));
      }
      is(seen.size >= 8, `only ${[...seen].join(' ')}`);
      await page.mouse.move(2, 2);
      await until(async () => (await keys(page)).held.length === 0, 'a key stays down');
    });
    await check('the switch opens when it is seen, and can be pressed', async () => {
      await bring(page, figure(page, 'Press the key'));
      await until(async () => (await time()) === 13.4, 'it does not open');
      const b = page.getByRole('button', { name: 'Press the key' });
      const box = await b.boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20);
      await page.mouse.down();
      await until(async () => (await keys(page)).held.join() === 'K', 'the button does nothing');
      await page.mouse.up();
      await until(async () => (await keys(page)).held.length === 0, 'it stays down');
      await b.focus();
      await page.keyboard.down('Space');
      await until(async () => (await keys(page)).held.includes('K'), 'nothing from the keyboard');
      await page.keyboard.up('Space');
      await until(async () => (await keys(page)).held.length === 0, 'it stays down');
      await page.mouse.move(720, 420);
      await page.waitForTimeout(80);
      same((await keys(page)).held.join(), '', 'held without a click');
      await page.mouse.down();
      await until(async () => (await keys(page)).held.join() === 'K', 'a click on the switch does nothing');
      await page.mouse.up();
      await page.getByRole('button', { name: 'Play again' }).click();
      await until(async () => (await time()) < 11, 'it does not play again');
      await until(async () => (await time()) === 13.4, 'it does not arrive again');
    });
    await check('it comes apart, and goes together again', async () => {
      const apart = page.locator('[class*="_figure"]', { has: page.getByRole('button', { name: /^(Take it apart|Put it together)$/ }) }).first();
      await bring(page, apart);
      await until(async () => (await time()) === 21, 'it stays closed');
      await apart.getByRole('button', { name: 'Put it together' }).click();
      await until(async () => (await time()) === 17.2, 'it stays open');
    });
    const own = page.locator('#make-your-own');
    await check('it takes the chosen colours, also when they are chosen quickly', async () => {
      await bring(page, '#make-your-own');
      await until(async () => (await time()) === 26.95, 'not there');
      for (const name of ['Navy', 'Sand', 'Lime']) await own.getByRole('radio', { name, exact: true }).check({ force: true });
      await until(async () => (await keys(page)).worn === 'navy-sand-lime', 'not what was chosen last');
      is(/^Navy case, sand keys, lime accents\./.test(await own.getByRole('status').innerText()), 'it is not said what was chosen');
    });
    await check('every picture keeps its own colour, and shows what it showed before', async () => {
      await bring(page, page.locator('[class*="_figure"]', { has: page.getByRole('button', { name: /^(Take it apart|Put it together)$/ }) }).first());
      await until(async () => (await keys(page)).t === 17.2 && (await keys(page)).worn === '', 'the closed keyboard is not black');
      await bring(page, '#make-your-own');
      await until(async () => (await keys(page)).t === 26.95 && (await keys(page)).worn === 'navy-sand-lime', 'the chosen colours are gone');
      is((await page.locator('[data-live]').count()) === 1, 'more than one live keyboard');
    });
    await check('typing on another page is left alone', async () => {
      await page.getByRole('contentinfo').getByRole('link', { name: /Start a project/ }).click();
      await page.waitForURL('**/contact');
      await page.waitForTimeout(600);
      await page.getByLabel('Your name').pressSequentially('Robin');
      same(await page.getByLabel('Your name').inputValue(), 'Robin', 'name');
      same((await keys(page)).held.join(), '', 'keys held');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();

    const phone = await open('/work/vanta', { size: [390, 844], touch: true });
    await check('on a phone a finger presses a key, and the page still scrolls', async () => {
      const p = phone.page;
      await p.waitForSelector('main [data-live]', { timeout: 20_000 });
      is(await p.getByText('Tap its keys.').isVisible(), 'no invitation');
      await bring(p, figure(p, 'Switch it on'));
      const box = await figure(p, 'Switch it on').boundingBox();
      const cdp = await phone.context.newCDPSession(p);
      const before = await p.evaluate(() => scrollY);
      const [x, y0] = [box.x + box.width * 0.5, box.y + box.height * 0.5];
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y0 }] });
      await until(async () => (await keys(p)).held.length > 0, 'nothing goes down');
      for (let y = y0 - 10; y > y0 - 240; y -= 20) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await until(async () => (await keys(p)).held.length === 0, 'a key stays down');
      is((await p.evaluate(() => scrollY)) > before + 60, 'the page did not move');
    });
    await phone.context.close();

    for (const [what, how] of [['without motion', { motion: 'reduce' }], ['without a graphics card', { graphics: false, wait: 1200 }], ['without JavaScript', { js: false, wait: 300 }]]) {
      const plain = await open('/work/vanta', how);
      await check(`${what} there are pictures of all of it`, async () => {
        const p = plain.page;
        same(await p.locator('canvas').count(), 0, 'canvases');
        for (const alt of [/^The whole keyboard on a dark floor/, /^One switch of the keyboard, cut open/, 'The keyboard in the edition Obsidian.']) same(await p.getByAltText(alt).filter({ visible: true }).count(), 1, `${alt}`);
        if (how.js === false) return;
        await p.getByRole('button', { name: 'Take it apart' }).click();
        await until(() => p.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
        await p.getByRole('radio', { name: 'Chalk' }).check({ force: true });
        same(await p.locator('#make-your-own').getByRole('radio').filter({ visible: true }).count(), 3, 'colours to choose from');
        await until(() => p.getByAltText('The keyboard in the edition Chalk.').evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of Chalk');
        is(!plain.log.errors.length, plain.log.errors.join(' | '));
      });
      await plain.context.close();
    }
  },

  /** Make your own: what a shop with a configurator needs to do. */
  async configurator(check) {
    const { page, context, log } = await open('/work/vanta?k75=silver-cobalt-red#make-your-own', { permissions: ['clipboard-read', 'clipboard-write'] });
    const own = page.locator('#make-your-own');
    const state = () => keys(page);
    const chosen = () => own.locator('input:checked').evaluateAll((all) => all.filter((e) => e.checkVisibility()).map((e) => e.value).join('-'));
    await check('a link opens the version it was made for', async () => {
      await page.waitForSelector('#make-your-own [data-live] canvas', { timeout: 20_000 });
      same(await chosen(), 'silver-cobalt-red', 'chosen');
      await until(async () => (await state()).worn === 'silver-cobalt-red', 'not in these colours');
    });
    await check('the link that is copied is the one for the version on screen', async () => {
      await own.getByRole('radio', { name: 'Plum' }).check({ force: true });
      await own.getByRole('button', { name: 'Copy the link' }).click();
      await until(() => own.getByRole('button', { name: 'Link copied' }).isVisible(), 'no answer');
      const u = new URL(await page.evaluate(() => navigator.clipboard.readText()));
      same(u.pathname + u.search + u.hash, '/work/vanta?k75=silver-plum-red#make-your-own', 'link');
    });
    await check('it can be used from the keyboard alone', async () => {
      await own.getByRole('radio', { name: 'Silver' }).focus();
      await page.keyboard.press('ArrowRight');
      same(await chosen(), 'navy-plum-red', 'chosen');
      await until(async () => (await state()).worn === 'navy-plum-red', 'the keyboard does not follow');
    });
    await check('a drag turns it, and a click presses a key', async () => {
      await page.waitForTimeout(500);
      await until(async () => { const a = (await state()).view.az; await page.waitForTimeout(400); return a === (await state()).view.az; }, 'it does not rest');
      const before = (await state()).view.az;
      const box = await own.locator('[class*="_canvas"]').boundingBox();
      const [x, y] = [box.x + box.width * 0.5, box.y + box.height * 0.5];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await until(async () => (await state()).held.length === 1, 'no key goes down');
      for (let i = 1; i <= 10; i++) await page.mouse.move(x - 12 * i, y);
      await until(async () => (await state()).held.length === 0, 'the key stays down');
      await page.mouse.up();
      await until(async () => (await state()).view.az > before + 35, 'it does not turn');
      same(await own.locator('[aria-pressed="true"]').count(), 0, 'views that are marked');
    });
    await check('the button at the top of the page leads to it, and stays on this page', async () => {
      await to(page, 0);
      await page.locator('article header').getByRole('link', { name: 'Make your own' }).click();
      await until(() => page.evaluate(() => Math.abs(document.querySelector('#make-your-own').getBoundingClientRect().top - 68) < 2), 'not there');
      same(await chosen(), 'navy-plum-red', 'chosen');
    });
    await check('its views lead there, and it opens in the chosen colours', async () => {
      await own.getByRole('button', { name: 'Top' }).click();
      await until(async () => (await state()).view.el > 30.5, 'not from above');
      await own.getByRole('button', { name: 'Front' }).click();
      await until(async () => Math.abs((await state()).view.el) < 0.1, 'not from the front');
      await own.getByRole('button', { name: 'Take it apart' }).click();
      await until(async () => (await state()).t === 21, 'it stays closed');
      same((await state()).worn, 'navy-plum-red', 'colours');
      await own.getByRole('button', { name: 'Put it together' }).click();
      await until(async () => (await state()).t === 26.95, 'it stays open');
    });
    await check('the picture can be saved, larger than on the screen', async () => {
      const download = page.waitForEvent('download');
      await own.getByRole('button', { name: 'Save the picture' }).click();
      const file = await download;
      same(file.suggestedFilename(), 'vanta-k75-navy-plum-red.jpg', 'name');
      const bytes = await readFile(await file.path());
      // the size stands in the frame header of a JPEG
      let i = 2;
      while (!(bytes[i + 1] >= 0xc0 && bytes[i + 1] <= 0xc2)) i += 2 + bytes.readUInt16BE(i + 2);
      same(bytes.readUInt16BE(i + 7), 2400, 'width');
      is(bytes.length > 60_000, `only ${bytes.length} bytes`);
    });
    await check('nonsense in the address does no harm', async () => {
      await page.goto(`${BASE}/work/vanta?k75=%3Cscript%3E-sand-x#make-your-own`, { waitUntil: 'load' });
      await page.waitForTimeout(500);
      same(await chosen(), 'graphite-sand-orange', 'chosen');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
    const phone = await open('/services/interactive-websites', { size: [390, 844], touch: true });
    await check('on a phone a finger turns it, and the page still scrolls', async () => {
      const p = phone.page;
      await bring(p, '#make-your-own');
      await p.waitForSelector('#make-your-own [data-live] canvas', { timeout: 20_000 });
      await until(async () => { const a = (await keys(p)).view.az; await p.waitForTimeout(400); return a === (await keys(p)).view.az; }, 'it does not rest');
      const box = await p.locator('#make-your-own [class*="_canvas"]').boundingBox();
      const cdp = await phone.context.newCDPSession(p);
      const touch = async (dx, dy) => {
        const [x, y] = [box.x + box.width * 0.6, box.y + box.height * 0.4];
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= 12; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + (dx * i) / 12, y: y + (dy * i) / 12 }] });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      };
      const [az, top] = [(await keys(p)).view.az, await p.evaluate(() => scrollY)];
      await touch(-150, 0);
      await until(async () => (await keys(p)).view.az > az + 35, 'it does not turn');
      await touch(0, -160);
      await until(() => p.evaluate((y) => scrollY > y + 60, top), 'the page does not scroll');
    });
    await phone.context.close();
  },

  async inquiry(check) {
    const { page, context, log } = await open('/contact', { permissions: ['clipboard-read', 'clipboard-write'] });
    const cdp = await context.newCDPSession(page);
    await cdp.send('Page.enable');
    const mails = [];
    cdp.on('Page.frameRequestedNavigation', (e) => e.url.startsWith('mailto:') && mails.push(e.url));
    const send = page.getByRole('button', { name: /email app/ });
    await check('an empty brief is not handed over', async () => {
      await send.click();
      await page.waitForTimeout(200);
      same(mails.length, 0, 'emails');
      same(await page.locator('[id$="-error"]').count(), 4, 'messages');
    });
    await check('focus goes to the first problem', async () => same(await page.evaluate(() => document.activeElement.name), 'services', 'focus'));
    await check('messages belong to their fields', async () => {
      for (const label of ['What are you building?', 'Your name', 'Business email']) {
        const f = page.getByLabel(label);
        same(await f.getAttribute('aria-invalid'), 'true', label);
        const ids = (await f.getAttribute('aria-describedby')).split(' ');
        is(ids.some((i) => i.endsWith('-error')), `${label} has no message`);
      }
    });
    await check('a wrong address is explained', async () => {
      await page.getByLabel('Business email').fill('robin.example.com');
      is(await page.getByText('This address is missing an @.').isVisible(), 'no explanation');
    });
    await check('messages go away as problems are solved', async () => {
      await page.getByLabel('Product animation').check({ force: true });
      await page.getByLabel('What are you building?').fill('A pocket-size field recorder with a machined body & a single dial.\nWe launch in autumn.');
      await page.getByLabel('Your name').fill('Robin Example');
      await page.getByLabel('Business email').fill('robin@example.com');
      same(await page.locator('[id$="-error"]').count(), 0, 'messages');
    });
    await check('the preview shows what was written', async () => {
      await page.getByLabel('Company').fill('Example Audio');
      await page.getByLabel('I’m not sure yet').check();
      const t = await page.getByRole('complementary', { name: 'Your brief' }).innerText();
      for (const s of ['Product animation', 'a single dial.', 'Example Audio', 'Not sure yet', 'robin@example.com']) is(t.includes(s), `missing ${s}`);
    });
    await check('a reload does not lose the draft', async () => {
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(500);
      same(await page.getByLabel('Your name').inputValue(), 'Robin Example', 'name');
      is(await page.getByLabel('Product animation').isChecked(), 'service lost');
    });
    await check('the brief can be copied', async () => {
      await page.getByRole('button', { name: 'Copy the brief' }).click();
      await page.waitForTimeout(200);
      const t = await page.evaluate(() => navigator.clipboard.readText());
      is(t.startsWith('PROJECT BRIEF') && t.includes('machined body & a single dial.\nWe launch') && t.includes('Email: robin@example.com'), t.slice(0, 80));
    });
    await check('a double click opens one email, correctly addressed', async () => {
      mails.length = 0;
      await send.dblclick();
      await page.waitForTimeout(600);
      same(mails.length, 1, 'emails');
      const u = new URL(mails[0]);
      same(u.pathname, 'buildfluxwebs@gmail.com', 'address');
      is(u.searchParams.get('subject').includes('Example Audio'), 'subject');
      is(u.searchParams.get('body').includes('machined body & a single dial.'), 'body');
    });
    await check('the page does not claim to have sent anything', async () => {
      const t = await page.getByRole('status').first().innerText();
      is(/Nothing has been sent from this page/.test(t), t);
      is(!/your brief has arrived|thank you|sent successfully/i.test(await page.locator('main').innerText()), 'claims success');
    });
    await check('everything written is still there afterwards', async () => same(await page.getByLabel('Your name').inputValue(), 'Robin Example', 'name'));
    await check('nothing was transmitted', async () => {
      same(log.posts.length, 0, 'posts');
      same(log.hosts.size, 0, 'other hosts');
    });
    await check('the form works from the keyboard alone', async () => {
      await page.evaluate(() => sessionStorage.clear());
      await page.goto(`${BASE}/contact`, { waitUntil: 'load' });
      await page.evaluate(() => sessionStorage.clear());
      await page.reload({ waitUntil: 'load' });
      await page.locator('input[name="services"]').first().focus();
      await page.keyboard.press('Space');
      for (let i = 0; i < 6; i++) await page.keyboard.press('Tab');
      await page.keyboard.type('A small lamp that folds flat, for people who travel.');
      await page.keyboard.press('Tab');
      await page.keyboard.type('Sam Sample');
      await page.keyboard.press('Tab');
      await page.keyboard.type('sam@example.com');
      mails.length = 0;
      await page.keyboard.press('Enter');
      await page.waitForTimeout(500);
      same(mails.length, 1, 'emails');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  async keyboard(check) {
    const { page, context } = await open('/', { wait: 1500 });
    const focused = () => page.evaluate(() => document.activeElement.textContent.trim() || document.activeElement.getAttribute('aria-label'));
    await check('the first stop skips to the content', async () => {
      await page.keyboard.press('Tab');
      same(await focused(), 'Skip to content', 'first stop');
      await page.waitForTimeout(300);
      is((await page.locator(':focus').boundingBox()).y >= 0, 'not visible');
      await page.keyboard.press('Enter');
      is((await page.evaluate(() => location.hash)) === '#main', 'did not jump');
    });
    await check('focus goes through the page in reading order, always marked and never under the bar', async () => {
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(600);
      const stops = [];
      for (let i = 0; i < 30; i++) {
        await page.keyboard.press('Tab');
        await page.waitForTimeout(40);
        stops.push(await page.evaluate(() => {
          const e = document.activeElement;
          const r = e.getBoundingClientRect();
          const bar = e.closest('nav') ? 0 : document.querySelector('nav[aria-label="Main"]').offsetHeight;
          return { name: (e.textContent.trim() || e.getAttribute('aria-label') || '').slice(0, 40), y: r.top + scrollY, seen: r.top >= bar - 1 && r.bottom <= innerHeight + 1, marked: getComputedStyle(e).outlineStyle !== 'none', bar: Boolean(e.closest('header nav')) };
        }));
      }
      const hidden = stops.slice(1).filter((s) => !s.seen).map((s) => s.name);
      is(!hidden.length, `not to be seen: ${hidden.join(', ')}`);
      is(stops.every((s) => s.marked), `not marked: ${stops.filter((s) => !s.marked).map((s) => s.name).join(', ')}`);
      const names = stops.map((s) => s.name).join(' > ');
      const order = ['Interactive websites', 'Digital experiences', 'Down to the first project', 'See the project VANTA', 'See the project AUREL', 'See the project MARGIN', 'Watch it large', 'Ask about this: Interactive'].map((n) => names.indexOf(n));
      is(order.every((x, i) => x >= 0 && (!i || x > order[i - 1])), names);
    });
    await context.close();
  },

  async phone(check) {
    const { page, context, log } = await open('/', { size: [390, 844], touch: true, wait: 1800 });
    await check('the menu opens, holds focus and closes', async () => {
      await page.getByRole('button', { name: 'Menu' }).tap();
      const d = page.getByRole('dialog', { name: 'Menu' });
      is(await d.isVisible(), 'closed');
      for (const l of ['Work', 'Services', 'How it works', 'About', 'Start a project']) is(await d.getByRole('link', { name: l, exact: true }).isVisible(), `${l} missing`);
      await page.keyboard.press('Escape');
      await until(async () => !(await d.isVisible()), 'still open');
    });
    await check('a menu link goes there and closes the menu', async () => {
      await page.getByRole('button', { name: 'Menu' }).tap();
      await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Services', exact: true }).tap();
      await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the menu stays open');
      await until(async () => Math.abs((await page.locator('#services').boundingBox()).y) < 140, 'not at services');
    });
    await check('films are cut for the phone', async () => {
      for (const [where, file] of [['#work [class*="_window"]', 'margin-app-tall.mp4'], ['#reel [class*="_film"]', 'reel-loop-tall.mp4']]) {
        await bring(page, where);
        await until(() => page.evaluate(([q, f]) => document.querySelector(`${q} video`)?.src.split('?')[0].endsWith(f), [where, file]), `${file} is not used`);
      }
    });
    await check('the showreel fills a phone with the film that is cut for it', () => watchLarge(page, '/video/reel-tall.mp4'));
    await check('targets are large enough for fingers', async () => {
      const small = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, textarea')]
        .filter((e) => e.checkVisibility() && !e.closest('dialog') && !e.closest('[aria-hidden="true"]') && !e.closest('[inert]') && !e.matches('[class*="skip"]'))
        .map((e) => ({ t: (e.textContent || e.name || '').trim().slice(0, 24), r: e.getBoundingClientRect() }))
        .filter(({ r, t }) => r.width && (r.height < 44 || r.width < 40) && !/@/.test(t)).map((x) => `${x.t} ${Math.round(x.r.width)}×${Math.round(x.r.height)}`));
      is(!small.length, small.join(', '));
    });
    await check('turning the phone keeps the page whole', async () => {
      await to(page, 0);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(700);
      same(await overflow(page), 0, 'overflow');
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForTimeout(700);
      same(await overflow(page), 0, 'overflow');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  /** After the first press the address is already the one of the link. The second press has to lead there as well. */
  async again(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    const every = async (link, id) => {
      for (const time of ['first', 'second', 'third']) {
        await to(page, id === 'top' ? 3000 : 0);
        await page.waitForTimeout(80);
        await link.click();
        await until(() => page.evaluate((i) => Math.abs(i === 'top' ? scrollY : document.getElementById(i).getBoundingClientRect().top) < 2, id), `the ${time} press did nothing`);
      }
    };
    const bar = page.getByRole('navigation', { name: 'Main' });
    await check('the arrow beside "Recent work" leads to the first project every time, whole in the window', async () => {
      for (const time of ['first', 'second', 'third']) {
        await to(page, 0);
        await page.waitForTimeout(80);
        await page.getByRole('link', { name: /^Down to the first project/ }).click();
        await until(async () => { const b = await page.locator('#work article').first().boundingBox(); return Math.abs(b.y - 68) < 2 && b.y + b.height <= 900; }, `the ${time} press did nothing`);
      }
    });
    for (const t of SERVICES)
      await check(`the picture "${t}" leads to that service every time`, async () => {
        for (const time of ['first', 'second', 'third']) {
          await to(page, 0);
          await page.waitForTimeout(80);
          await page.locator('main header').getByRole('link', { name: t }).click();
          await until(async () => { const b = await page.locator('#services').getByRole('heading', { name: t }).boundingBox(); return b.y > 68 && b.y + b.height < 900; }, `the ${time} press did nothing`);
          is((await page.locator('#services li', { has: page.getByRole('heading', { name: t }) }).boundingBox()).y >= 68, 'its picture is under the bar');
        }
      });
    for (const [name, id] of [['Work', 'work'], ['Services', 'services'], ['How it works', 'process'], ['About', 'about']]) await check(`"${name}" in the bar works every time`, () => every(bar.getByRole('link', { name, exact: true }), id));
    await check('the name in the bar leads to the top every time', () => every(bar.getByRole('link', { name: 'BuildFlux, home' }), 'top'));
    await context.close();
  },

  /** On a computer nothing is larger than what can be seen at once: pictures, films, projects with their words, the end of the page. */
  async whole(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const [w, h] of [[2560, 1300], [1920, 950], [1815, 841], [1536, 730], [1440, 900], [1366, 650], [1280, 720], [1024, 768]])
      for (const p of PAGES.filter((x) => x !== '/contact'))
        await check(`every part of ${p} fits the window at ${w} × ${h}`, async () => {
          await page.setViewportSize({ width: w, height: h });
          await page.goto(BASE + p, { waitUntil: 'load' });
          await page.waitForTimeout(250);
          const large = await page.evaluate(() => {
            const seen = innerHeight - document.querySelector('nav[aria-label="Main"]').offsetHeight;
            const parts = [...document.querySelectorAll('[class*="_frame"], [class*="_box"], [class*="_window"], [class*="_phones"], figure picture, #work article, footer')].map((e) => [e.getBoundingClientRect().height, `${e.tagName} ${e.closest('article, section, figure')?.querySelector('h2, h3, figcaption')?.textContent ?? ''}`]);
            const first = document.querySelector('main > header');
            if (first?.offsetHeight > innerHeight + 1) parts.push([first.offsetHeight, 'the first screen']);
            const reel = document.querySelector('#reel');
            if (reel) {
              const b = ['h2', '[class*="_frame"]', 'button'].map((s) => reel.querySelector(s).getBoundingClientRect());
              parts.push([Math.max(...b.map((x) => x.bottom)) - Math.min(...b.map((x) => x.top)), 'the showreel with its title and buttons']);
            }
            return parts.filter(([high]) => high > seen + 1).map(([high, what]) => `${what} (${Math.round(high)} of ${seen})`);
          });
          is(!large.length, large.join(', '));
          const short = await page.evaluate(() => {
            const side = parseFloat(getComputedStyle(document.querySelector('nav[aria-label="Main"]')).paddingLeft) || document.querySelector('main h2, main h1').getBoundingClientRect().left;
            return [...document.querySelectorAll('[class*="_full"] > picture, [class*="_full"]:not([class*="_panel"]) img, [class*="_compare"] [class*="_ground"], [class*="_offers"] ul')]
              .map((e) => [e.getBoundingClientRect(), e])
              .filter(([r]) => Math.abs(r.left - side) > 3 || Math.abs(document.documentElement.clientWidth - side - r.right) > 3)
              .map(([r, e]) => `${(e.querySelector('img') ?? e).currentSrc?.split('/').pop() ?? e.className} from ${Math.round(r.left)} to ${Math.round(r.right)}, the page from ${side}`);
          });
          is(!short.length, `not from side to side: ${short.join(', ')}`);
        });
    await context.close();
  },

  /** A picture may lose some of its ground when it fills its place, but never a part of the product. */
  async products(check) {
    // where the product stands in its picture: left, top, right, bottom
    const STANDS = {
      'aurel/whole': [0.298, 0.076, 0.702, 0.815], 'aurel/hero': [0.473, 0.076, 0.836, 0.815], 'aurel/front': [0.307, 0.099, 0.688, 0.884], 'aurel/side': [0.257, 0.088, 0.727, 0.91],
      'aurel/flat': [0.237, 0.139, 0.779, 0.818], 'aurel/inside': [0.051, 0.203, 0.922, 0.751], 'aurel/positions': [0.03, 0.05, 0.97, 0.93],
      'vanta/obsidian-tall': [0.02, 0.256, 0.951, 0.695], 'vanta/chalk-tall': [0.01, 0.254, 0.955, 0.703], 'vanta/cobalt-tall': [0.035, 0.254, 0.948, 0.695],
      'vanta/open': [0.197, 0.167, 0.784, 0.807], 'vanta/inside-tall': [0.086, 0.204, 0.885, 0.776], 'vanta/switch-tall': [0.154, 0.282, 0.864, 0.881], 'vanta/from-light-tall': [0.051, 0.319, 0.969, 0.62], 'vanta/hero': [0.106, 0.276, 0.905, 0.7],
      'vanta/inside': [0.361, 0.061, 0.882, 0.901], 'vanta/obsidian': [0.098, 0.098, 0.867, 0.905], 'vanta/chalk': [0.096, 0.096, 0.875, 0.919], 'vanta/cobalt': [0.098, 0.098, 0.873, 0.889],
      'vanta/overhead': [0.061, 0.163, 0.932, 0.825], 'vanta/underside': [0.088, 0.096, 0.894, 0.901], 'vanta/blender': [0.107, 0.203, 0.906, 0.759], 'vanta/browser': [0.107, 0.203, 0.906, 0.759],
    };
    // the headline of the website together with the sculpture below or beside it; the sculpture in the program
    Object.assign(STANDS, { 'margin/ui-hero-below': [0.102, 0.045, 0.968, 0.566], 'margin/ui-hero-beside': [0.0985, 0.09, 0.9705, 0.812], 'margin/ui-model': [0.225, 0.086, 0.736, 0.925], 'margin/ui-model-wide': [0.31, 0.163, 0.67, 0.93], 'margin/ui-model-low': [0.322, 0.169, 0.653, 0.836], 'vanta/open-wide': [0.238, 0.117, 0.748, 0.854] });
    const { page, context } = await open('/', { motion: 'reduce' });
    const seen = new Set();
    for (const [w, h] of [[2560, 1300], [1920, 1080], [1905, 918], [1623, 800], [1536, 730], [1440, 1000], [1440, 900], [1440, 789], [1366, 650], [1280, 900], [1280, 720], [1180, 745], [1024, 768], [820, 1180], [768, 1024], [810, 1010], [768, 954], [440, 763], [390, 844], [390, 664], [360, 640]])
      await check(`no product is cut off at ${w} × ${h}`, async () => {
        await page.setViewportSize({ width: w, height: h });
        for (const p of [...PAGES.filter((x) => x !== '/contact'), '/portfolio']) {
          await page.goto(BASE + p, { waitUntil: 'load' });
          const found = await page.evaluate((stands) => [...document.querySelectorAll('picture img')].flatMap((e) => {
            // the picture that belongs to this window, whether it has been loaded or not. An upright one says its own size
            const source = [...e.parentElement.querySelectorAll('source')].find((x) => !x.media || matchMedia(x.media).matches);
            const name = source.srcset.match(/projects\/([\w-]+\/[\w-]+?)-\d+\.\w+ /)?.[1];
            const at = stands[name];
            const box = e.getBoundingClientRect();
            if (!at || !e.checkVisibility() || !box.width) return [];
            const { objectFit, objectPosition } = getComputedStyle(e);
            const [x, y] = objectPosition.split(' ').map((v) => parseFloat(v) / 100);
            const sized = source.hasAttribute('width') ? source : e;
            const own = sized.getAttribute('width') / sized.getAttribute('height');
            const place = box.width / box.height;
            const [wide, high] = objectFit === 'cover' ? [Math.min(1, place / own), Math.min(1, own / place)] : [1, 1];
            const [left, top] = [(1 - wide) * x, (1 - high) * y];
            const less = Math.max(left - at[0], top - at[1], at[2] - left - wide, at[3] - top - high);
            return [[name, less, Math.round(box.width), Math.round(box.height)]];
          }), STANDS);
          found.forEach(([n]) => seen.add(n));
          const cut = found.filter(([, less]) => less > 0.012);
          is(!cut.length, `${p}: ${cut.map(([n, less, a, b]) => `${n} loses ${(less * 100).toFixed(1)} % at ${a} × ${b}`).join(', ')}`);
        }
      });
    await check('and all of these pictures were looked at', async () => same(Object.keys(STANDS).filter((n) => !seen.has(n)).join(), '', 'not found'));
    await context.close();
  },

  /** No picture is shown larger than the file that was loaded for it, unless there is no larger one. */
  async sharp(check) {
    for (const [size, scale] of [[[1815, 841], 1], [[1440, 900], 1], [[1440, 900], 2], [[1920, 1080], 1], [[390, 844], 3]]) {
      const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
      const page = await context.newPage();
      for (const p of PAGES.filter((x) => x !== '/contact'))
        await check(`the pictures of ${p} are sharp at ${size.join(' × ')}, ${scale} pixels per point`, async () => {
          await page.goto(BASE + p, { waitUntil: 'load' });
          const soft = await page.evaluate(async () => {
            const bad = [];
            for (const e of document.querySelectorAll('main picture img')) {
              if (!e.checkVisibility()) continue;
              e.scrollIntoView({ block: 'center', behavior: 'instant' });
              await e.decode().catch(() => {});
              const width = (url) => +url.match(/-(\d+)\.\w+$/)?.[1];
              const all = [...e.parentElement.querySelectorAll('source')].filter((x) => !x.media || matchMedia(x.media).matches)[0].srcset.split(', ').map((x) => width(x.split(' ')[0]));
              const r = e.getBoundingClientRect();
              const file = width(e.currentSrc);
              // it covers its box, so the longer side decides
              const shape = e.naturalWidth / e.naturalHeight;
              const needed = Math.max(r.width, getComputedStyle(e).objectFit === 'cover' ? r.height * shape : 0) * devicePixelRatio;
              if (file < needed * 0.97 && file < Math.max(...all)) bad.push(`${e.currentSrc.split('/').pop()} for ${Math.round(needed)}`);
            }
            return bad;
          });
          is(!soft.length, soft.join(', '));
        });
      await context.close();
    }
  },

  /** Nothing is ever read through the bar at the top, wherever the page is. */
  async bar(check) {
    for (const [w, h] of [[1815, 841], [390, 844]]) {
      const { page, context } = await open('/', { size: [w, h], motion: 'reduce' });
      for (const p of [...PAGES, '/portfolio', '/nowhere'])
        await check(`the bar has a ground, and can be read, all the way down ${p} at ${w} × ${h}`, async () => {
          await page.goto(BASE + p, { waitUntil: 'load' });
          await page.addStyleTag({ content: 'nav[aria-label="Main"]{transition:none!important}' });
          const bad = await page.evaluate(async () => {
            const bar = document.querySelector('nav[aria-label="Main"]');
            const parse = (c) => c.match(/[\d.]+/g).map(Number);
            const light = ([r, g, b]) => { const [x, y, z] = [r, g, b].map((v) => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * x + 0.7152 * y + 0.0722 * z; };
            const found = [];
            for (let y = 0; y <= document.documentElement.scrollHeight - innerHeight; y += 137) {
              scrollTo({ top: y, behavior: 'instant' });
              await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
              const { backgroundColor, color } = getComputedStyle(bar);
              const [ground, text] = [parse(backgroundColor), parse(color)];
              const [a, b] = [light(ground), light(text)].sort((x, z) => z - x);
              if ((ground[3] ?? 1) < 0.99) found.push(`${y}: ground ${backgroundColor}`);
              else if ((a + 0.05) / (b + 0.05) < 7) found.push(`${y}: ${color} on ${backgroundColor}`);
            }
            return found;
          });
          is(!bad.length, `${bad.length} places, first ${bad[0]}`);
        });
      await check(`the logo stands in the top left corner of every page at ${w} × ${h}`, async () => {
        const logo = (link) => link.evaluate((a) => {
          const [mark, name] = a.querySelectorAll('svg');
          if (!mark || !name) return 'there is no logo beside the name';
          const [m, n, all] = [mark, name, a.parentElement].map((e) => e.getBoundingClientRect());
          const [line, curve] = [...mark.querySelectorAll('path')].map((e) => getComputedStyle(e).fill);
          if (Math.abs(m.left - all.left - parseFloat(getComputedStyle(a.parentElement).paddingLeft)) > 1) return `it begins at ${m.left}`;
          if (Math.abs((m.top + m.bottom) / 2 - (all.top + all.bottom) / 2) > 1.5 || m.height < 32) return `it is ${m.height} high and its middle at ${(m.top + m.bottom) / 2}`;
          if (n.left - m.right < 8 || n.left - m.right > 20) return `the name is ${n.left - m.right} beside it`;
          return line === getComputedStyle(a).color && curve === 'rgb(255, 77, 36)' ? '' : `${line} and ${curve}`;
        });
        for (const p of [...PAGES, '/portfolio', '/nowhere']) {
          await page.goto(BASE + p, { waitUntil: 'load' });
          same(await logo(page.locator('nav[aria-label="Main"] a').first()), '', p);
        }
        if (w >= 860) return;
        await page.getByRole('button', { name: 'Menu' }).click();
        same(await logo(page.locator('dialog[open] a').first()), '', 'in the open menu');
      });
      await check(`on the home page the bar goes with the section behind it at ${w} × ${h}`, async () => {
        await page.goto(`${BASE}/`, { waitUntil: 'load' });
        for (const [id, ground] of [['work', 'dark'], ['project-aurel', 'light'], ['project-margin', 'dark'], ['services', 'light']]) {
          await page.evaluate((i) => scrollTo({ top: document.getElementById(i).getBoundingClientRect().top + scrollY + 10, behavior: 'instant' }), id);
          await until(async () => (await page.locator('nav[aria-label="Main"]').getAttribute('data-ground')) === ground, `not ${ground} at ${id}`);
        }
      });
      await context.close();
    }
  },

  /** Large type has large invisible boxes. They must not lie on a link. */
  async reach(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const p of [...PAGES, '/portfolio', '/nowhere'])
      for (const [w, h] of [[1440, 900], [390, 844]])
        await check(`every link and button of ${p} can be hit at ${w} × ${h}`, async () => {
          await page.setViewportSize({ width: w, height: h });
          await page.goto(BASE + p, { waitUntil: 'load' });
          await page.waitForTimeout(300);
          const missed = await page.evaluate(() => {
            const bad = [];
            for (const e of document.querySelectorAll('a[href], button, input:not([type="range"]), textarea')) {
              if (!e.checkVisibility() || e.closest('dialog, [aria-hidden="true"], [class*="trap"]') || e.matches('[class*="skip"], :disabled')) continue;
              if (!e.closest('nav[aria-label="Main"]')) {
                const r = e.getBoundingClientRect();
                scrollTo({ top: scrollY + r.top - innerHeight / 2, behavior: 'instant' });
              }
              const r = e.getBoundingClientRect();
              for (const [x, y] of [[0.5, 0.5], [0.5, 0.15], [0.5, 0.85], [0.08, 0.5], [0.92, 0.5]]) {
                const [px, py] = [r.left + r.width * x, r.top + r.height * y];
                if (py < 0 || py > innerHeight) continue;
                const hit = document.elementFromPoint(px, py);
                if (hit && (e.contains(hit) || hit.contains(e) && hit.matches('label'))) continue;
                bad.push(`${(e.textContent || e.name).trim().slice(0, 24)} (${hit?.tagName})`);
                break;
              }
            }
            return bad;
          });
          is(!missed.length, missed.join(', '));
        });
    await context.close();
  },

  async sizes(check) {
    const { page, context, log } = await open('/', { motion: 'no-preference' });
    for (const p of [...PAGES, '/portfolio']) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      for (const [w, h] of VIEWPORTS) {
        await check(`${p} at ${w} × ${h}`, async () => {
          await page.setViewportSize({ width: w, height: h });
          await to(page, 0);
          await page.waitForTimeout(160);
          let worst = await overflow(page);
          const total = await page.evaluate(() => document.documentElement.scrollHeight);
          for (const f of [0.25, 0.5, 0.75, 1]) {
            await to(page, (total - h) * f);
            await page.waitForTimeout(40);
            worst = Math.max(worst, await overflow(page));
          }
          same(worst, 0, 'sideways overflow');
          // headings and texts must fit the screen they are on
          const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, main p, main button, main a')].filter((e) => e.checkVisibility() && !e.closest('[aria-hidden="true"], .sr-only')).filter((e) => {
            const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('.sr-only') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
            for (let n = words.nextNode(); n; n = words.nextNode()) {
              const r = document.createRange();
              r.selectNodeContents(n);
              const b = r.getBoundingClientRect();
              if (b.width > 0 && (b.right > innerWidth + 1 || b.left < -6)) return true;
            }
            return false;
          }).map((e) => e.textContent.slice(0, 30)));
          is(!cut.length, `cut off: ${cut.join(' | ')}`);
        });
      }
    }
    await check('no errors', async () => is(!log.errors.length, [...new Set(log.errors)].join(' | ')));
    await context.close();
  },

  /** On the first screen nothing lies on anything else, and nothing is cut off, in windows of any shape. */
  async collisions(check) {
    const { page, context } = await open('/', { graphics: false });
    for (const [w, h] of [[2560, 1440], [1920, 1080], [1920, 940], [1815, 841], [1536, 730], [1440, 900], [1366, 657], [1366, 560], [1280, 800], [1024, 768], [1024, 1366], [844, 390], [768, 1024], [430, 932], [390, 844], [390, 664], [375, 812], [360, 640], [320, 568]]) {
      await check(`the first screen at ${w} × ${h}`, async () => {
        await page.setViewportSize({ width: w, height: h });
        await to(page, 0);
        await page.waitForTimeout(200);
        const found = await page.evaluate(() => {
          const hero = document.querySelector('main header');
          const whole = hero.getBoundingClientRect();
          // the words themselves. Letters are lower than the box they stand in
          const words = (e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            return [...r.getClientRects()].filter((b) => b.width > 1).map((b) => [b.left, b.top + b.height * 0.18, b.right, b.bottom - b.height * 0.14]);
          };
          const box = (e) => { const b = e.getBoundingClientRect(); return [[b.left, b.top, b.right, b.bottom]]; };
          const seen = (q) => [...hero.querySelectorAll(q)].filter((e) => e.checkVisibility());
          const all = [['bar', box(document.querySelector('nav[aria-label="Main"]'))], ...seen('svg').map((e) => ['name', box(e)]), ['headline', words(hero.querySelector('h1'))], ['text', words(hero.querySelector('p'))],
            ...seen('li').flatMap((li, i) => [[`picture ${i + 1}`, box(li.querySelector('picture'))], ...[...li.querySelectorAll('strong, a > span')].filter((e) => e.checkVisibility()).map((e) => [`words ${i + 1}`, words(e)])])];
          const hit = (p, q) => p[0] < q[2] - 1 && q[0] < p[2] - 1 && p[1] < q[3] - 1 && q[1] < p[3] - 1;
          const bad = [];
          for (const [i, [n, boxes]] of all.entries()) {
            for (const [m, others] of all.slice(i + 1)) if (boxes.some((p) => others.some((q) => hit(p, q)))) bad.push(`${n} on ${m}`);
            if (n !== 'bar' && boxes.some((b) => b[0] < whole.left - 1 || b[2] > whole.right + 1 || b[3] > whole.bottom + 1)) bad.push(`${n} is cut off`);
          }
          const low = seen('picture').map((e) => Math.round(e.getBoundingClientRect().height)).filter((x) => x < 72);
          if (low.length) bad.push(`pictures only ${low.join(', ')} px high`);
          return { bad, count: `${seen('svg').length} name, ${seen('picture').length} pictures, ${all.every(([, b]) => b.length > 0)}` };
        });
        same(found.count, '1 name, 4 pictures, true', 'found');
        is(!found.bad.length, found.bad.join(', '));
      });
    }
    await context.close();
  },

  async calm(check) {
    const { page, context, log } = await open('/', { motion: 'reduce' });
    await check('nothing is live, and nothing moves by itself', async () => {
      same(await page.locator('canvas, :not(dialog) > video').count(), 0, 'canvases and films');
      for (const id of ['work', 'reel', 'services', 'process', 'about', 'questions']) await bring(page, `#${id}`, 250);
      const running = () => page.evaluate(() => [
        ...document.getAnimations().filter((a) => a.playState === 'running').map((a) => `${a.animationName ?? a.transitionProperty} of ${a.effect.target?.tagName} “${(a.effect.target?.textContent ?? '').trim().slice(0, 20)}”`),
        ...[...document.querySelectorAll('video')].filter((v) => !v.paused).map((v) => v.currentSrc),
      ]);
      // coming to a light section, the bar changes its colour within 0.16 s: that may end first
      if ((await running()).length) await page.waitForTimeout(500);
      const moving = await running();
      is(!moving.length, `running: ${moving.join(', ')}`);
    });
    await check('the showreel still runs when somebody asks for it', async () => {
      await bring(page, '#reel');
      await page.getByRole('button', { name: 'Watch it large' }).click();
      await until(() => page.locator('dialog[open] video').evaluate((v) => !v.paused && v.currentTime > 13.4), 'it does not run');
      await page.keyboard.press('Escape');
      await until(async () => (await page.locator('dialog[open]').count()) === 0, 'it stays open');
    });
    await check('the keyboard can still be taken apart', async () => {
      await page.getByRole('button', { name: 'Take it apart' }).click();
      await until(() => page.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  async plain(check) {
    const TEXTS = ['I make', 'BuildFlux is one person', 'Three concept projects', 'A magnetic keyboard', 'A review tool for design teams', 'Four things you can order', 'Everything happens in writing', 'BuildFlux is not an agency.', 'That depends on how much has to be made.'];
    const off = await open('/', { js: false, wait: 200 });
    await check('without JavaScript the home page can be read', async () => {
      const t = await off.page.locator('main').innerText();
      for (const s of TEXTS) is(t.includes(s), `missing ${s}`);
      for (const s of SERVICES) is(await off.page.locator('main header').getByRole('link', { name: s }).locator('img').isVisible(), `no picture of ${s}`);
    });
    await off.page.goto(`${BASE}/contact`);
    await check('without JavaScript there is still an address', async () => is(await off.page.locator('main a[href^="mailto:"]').first().isVisible(), 'none'));
    await off.context.close();

    const flat = await open('/', { wait: 1200, graphics: false, init: () => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest); };
    } });
    const weak = await open('/', { wait: 1200, graphics: false });
    for (const [what, { page, log }] of [['without WebGL', flat], ['on a computer without a graphics card', weak]])
      await check(`${what} the pictures stay`, async () => {
        same(await page.locator('[data-live]').count(), 0, 'live pictures');
        await page.getByRole('button', { name: 'Take it apart' }).click();
        await until(() => page.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
        is(!log.errors.length, log.errors.join(' | '));
      });
    await flat.context.close();
    await weak.context.close();
  },

  async loading(check) {
    for (const size of [[1440, 900], [390, 844]]) {
      const [empty, full] = await Promise.all([true, false].map(async (block) => {
        const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, reducedMotion: 'reduce' });
        const page = await context.newPage();
        if (block) await page.route(/\.(avif|webp)$/, (r) => r.abort());
        return { page, context };
      }));
      for (const p of PAGES)
        await check(`nothing on ${p} jumps when the pictures arrive, at ${size.join(' × ')}`, async () => {
          const [a, b] = await Promise.all([empty, full].map(async ({ page }) => {
            await page.goto(BASE + p, { waitUntil: 'load' });
            for (let y = 0; y < (await page.evaluate(() => document.documentElement.scrollHeight)); y += size[1]) { await to(page, y); await page.waitForTimeout(60); }
            await page.evaluate(() => document.fonts.ready);
            return page.evaluate(() => [...document.querySelectorAll('main section, main article, main figure, main li, footer')].map((e) => `${e.id || e.className.split(' ')[0] || e.tagName} ${Math.round(e.getBoundingClientRect().top + scrollY)}`));
          }));
          // shapes are written with rounded sizes, which makes a pixel of difference here and there
          const top = (x) => +x?.split(' ').at(-1);
          const moved = b.filter((x, i) => !(Math.abs(top(x) - top(a[i])) <= 2));
          is(b.length === a.length && !moved.length, `${moved.length} places, first ${moved[0]}, before ${a[b.indexOf(moved[0])]}`);
        });
      await Promise.all([empty.context.close(), full.context.close()]);
    }
    let release;
    const held = new Promise((r) => (release = r));
    const slow = await open('/', { wait: 700, chunks: async (route) => { await held; await route.continue().catch(() => {}); } });
    await check('before the scripts arrive the first screen is complete', async () => {
      is(await slow.page.getByRole('heading', { level: 1 }).isVisible(), 'no headline');
      is(await slow.page.locator('main header picture img').evaluateAll((all) => all.length === 4 && all.every((e) => e.complete && e.naturalWidth > 0)), 'a picture is missing');
    });
    await check('and when they do arrive, the keyboard comes alive', async () => {
      release();
      await bring(slow.page, '#work [class*="_figure"]');
      await slow.page.waitForSelector('#work [data-live] canvas', { timeout: 20_000 });
    });
    await slow.context.close();

    const broken = await open('/', { wait: 1500, chunks: (route) => route.abort() });
    await check('if they never arrive, the page can be read and used', async () => {
      same(await broken.page.evaluate(() => document.documentElement.dataset.motion), 'off', 'motion');
      for (const t of ['I make', 'Three concept projects', 'Four things you can order', 'Everything happens in writing']) is(await broken.page.getByText(t).first().isVisible(), `${t} hidden`);
      is(await broken.page.getByAltText(/^The keyboard taken apart|^The whole keyboard/).first().isVisible(), 'no picture of VANTA');
      await broken.page.getByRole('link', { name: 'See the project MARGIN' }).click();
      await broken.page.waitForURL('**/work/margin');
    });
    await broken.context.close();
  },

  async axe(check) {
    const source = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    for (const [path, motion, places] of [['/', 'no-preference', ['main header', '#work', '#reel', '#services', '#process', '#about', '#questions', 'footer']], ['/', 'reduce', ['main']], ['/work/vanta', 'no-preference', ['main', '#make-your-own']], ['/work/vanta', 'reduce', ['main']], ['/work/aurel', 'no-preference', ['main']], ['/work/margin', 'no-preference', ['main', '[aria-labelledby="live-title"]']], ...ORDERS.map(([, p]) => [p, 'reduce', ['main']]), ['/portfolio', 'reduce', ['main']], ['/contact', 'reduce', ['main']], ['/nowhere', 'reduce', ['main']]]) {
      const { page, context } = await open(path, { motion, wait: 1500 });
      await page.evaluate(source);
      for (const place of places)
        await check(`${path} ${motion === 'reduce' ? 'without motion' : `at ${place}`}`, async () => {
          if (place !== 'main') await bring(page, place, 900);
          const v = await page.evaluate(async () => {
            const r = await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] });
            return r.violations.map((x) => `${x.id} (${x.impact}) ${x.nodes.length}× ${x.nodes[0].target.join(' ').slice(0, 90)}`);
          });
          is(!v.length, v.join(' ; '));
        });
      await context.close();
    }
  },
};

const chosen = Object.entries(groups).filter(([n]) => !only.length || only.includes(n));
const queue = [...chosen];
await Promise.all(Array.from({ length: 3 }, async () => {
  for (let g = queue.shift(); g; g = queue.shift()) {
    const [name, fn] = g;
    await fn(suite(name)).catch((e) => results.push({ group: name, name: 'group', ok: false, note: String(e.message).split('\n')[0] }));
  }
}));
await browser.close();

for (const [name] of chosen) {
  const own = results.filter((r) => r.group === name);
  console.log(`\n${name}: ${own.filter((r) => r.ok).length} of ${own.length}`);
  for (const r of own.filter((x) => !x.ok)) console.log(`  ✗ ${r.name}: ${r.note}`);
}
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed} of ${results.length} checks pass`);
await mkdir('tests/output', { recursive: true });
await writeFile('tests/output/e2e.json', JSON.stringify({ base: BASE, results }, null, 1));
process.exitCode = failed ? 1 : 0;

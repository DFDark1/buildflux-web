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
const PAGES = ['/', '/work/vanta', '/work/margin', '/contact'];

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
    for (const p of PAGES) await check(`${p} answers`, async () => same((await get(p)).status, 200, 'status'));
    for (const p of ['/work/aurel', '/nowhere']) await check(`${p} does not exist`, async () => same((await get(p)).status, 404, 'status'));
    await check('/work leads to the work', async () => {
      const r = await get('/work');
      is([307, 308].includes(r.status) && r.headers.get('location').endsWith('/#work'), `went to ${r.headers.get('location')}`);
    });
    await check('the live MARGIN build is served', async () => same((await get('/live/margin/index.html')).status, 200, 'status'));
    await check('unfinished projects are not mentioned anywhere public', async () => {
      for (const p of [...PAGES, '/sitemap.xml']) is(!/aurel/i.test(await (await get(p)).text()), `found on ${p}`);
    });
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
    for (const p of [...PAGES, '/nowhere']) {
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
        await inside(page.getByRole('heading', { level: 1, name: 'We make products move.' }), 'the headline');
        await inside(page.getByText('We design and build interactive websites, 3D product visuals and product films.'), 'what the studio does');
        await inside(page.locator('main header').getByRole('link', { name: 'See our work' }), 'the way to the work');
        await inside(page.locator('main header').getByRole('link', { name: 'Start a project' }), 'the way to an order');
      });
    await page.setViewportSize({ width: 1440, height: 900 });
    await check('every section has a plain name, in this order', async () => {
      const names = await page.$$eval('main h2', (h) => h.map((e) => e.textContent));
      same(names.join(), 'Work,Showreel,Services,How we work,Studio', 'headings');
    });
    await check('the work begins right after the first screen, and what can be ordered within six more', async () => {
      const at = await page.evaluate(() => ['work', 'services'].map((id) => document.getElementById(id).getBoundingClientRect().top + scrollY).concat(document.documentElement.scrollHeight).map((y) => +(y / innerHeight).toFixed(1)));
      is(at[0] <= 1 && at[1] <= 7 && at[2] <= 14, `work, services and end at ${at.join(', ')} screens`);
      return `services after ${at[1]} screens, end after ${at[2]}`;
    });
    await check('every project says that it is an own concept', async () => {
      is(await page.getByText('Our own concept projects. The brands are invented.').isVisible(), 'not said at the work');
      for (const p of ['/work/vanta', '/work/margin']) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        is(await page.getByText('Self-initiated concept project, 2026. The brand and the product are invented.').isVisible(), `not said on ${p}`);
      }
    });
    await check('no page holds the visitor: nothing is pinned but the bar at the top', async () => {
      for (const p of ['/', '/work/vanta', '/work/margin']) {
        await page.goto(BASE + p, { waitUntil: 'load' });
        const stuck = await page.$$eval('main *, footer *', (all) => all.filter((e) => /sticky|fixed/.test(getComputedStyle(e).position) && !e.closest('dialog')).map((e) => e.className));
        is(!stuck.length, `${p}: ${stuck.join()}`);
      }
    });
    await context.close();
  },

  async hero(check) {
    const { page, context, log } = await open('/', { init: () => {
      window.hits = [];
      new MutationObserver((list) => list.forEach((m) => m.attributeName === 'data-hit' && 'hit' in m.target.dataset && window.hits.push(m.target.dataset.letter)))
        .observe(document, { subtree: true, attributes: true, attributeFilter: ['data-hit'] });
    } });
    const lit = () => page.evaluate(() => [...document.querySelectorAll('[data-shape="wide"] [data-letter]')].filter((p) => 'lit' in p.dataset).length);
    await check('the live keyboard takes the place of the picture', async () => {
      await page.waitForSelector('main header [data-live] canvas', { timeout: 20_000 });
      same(await page.locator('canvas').count(), 1, 'canvases');
    });
    await check('it types the name, and then rests', async () => {
      await until(async () => (await lit()) === 10, 'not all letters are lit');
      await until(async () => (await keys(page)).held.length === 0, 'a key stays down');
    });
    await check('the visitor types on it, and letters of the name answer', async () => {
      await page.keyboard.down('KeyF');
      await page.keyboard.down('Shift');
      await until(async () => (await keys(page)).held.sort().join() === 'F,LShift', 'not held');
      await page.keyboard.up('KeyF');
      await page.keyboard.up('Shift');
      await until(async () => (await keys(page)).held.length === 0, 'still held');
      const hits = await page.evaluate(() => [...new Set(window.hits)]);
      same(hits.join(), '5', 'letters that flashed');
    });
    await check('keys give way under the mouse, and a click counts as typing', async () => {
      const seen = new Set();
      for (let x = 340; x < 1120; x += 52) {
        await page.mouse.move(x, 395 + (x - 340) * 0.2);
        await page.waitForTimeout(30);
        (await keys(page)).held.forEach((k) => seen.add(k));
      }
      is(seen.size >= 8, `only ${[...seen].join(' ')}`);
      same((await page.evaluate(() => window.hits.length)) > 0 && (await page.evaluate(() => [...new Set(window.hits)].join())), '5', 'hovering made letters flash');
      await page.mouse.down();
      await page.mouse.up();
      await page.mouse.move(700, 880);
      await until(async () => (await keys(page)).held.length === 0, 'a key stays down');
    });
    await check('the first button leads to the work', async () => {
      await page.locator('main header').getByRole('link', { name: 'See our work' }).click();
      await until(async () => { const b = await page.getByRole('heading', { name: 'Work', exact: true }).boundingBox(); return b.y > 60 && b.y < 500; }, 'the heading is not on screen');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();

    // the still picture and the live keyboard have to look the same, or the first screen jumps
    const { createHash } = await import('node:crypto');
    const sharp = (await import('sharp')).default;
    for (const [size, touch] of [[[1440, 900], false], [[1366, 657], false], [[390, 844], true]])
      await check(`nothing jumps when the live keyboard arrives at ${size.join(' × ')}`, async () => {
        const [still, live] = await Promise.all([open('/', { size, touch, graphics: false, wait: 1500 }), open('/', { size, touch, wait: 600 })]);
        await live.page.waitForSelector('main header [data-live] canvas', { timeout: 20_000 });
        await live.page.waitForTimeout(2600);
        const shots = await Promise.all([still, live].map(({ page: p }) => p.addStyleTag({ content: '[class*="_live"]{visibility:hidden!important}' }).then(() => p.screenshot())));
        const [a, b] = await Promise.all(shots.map((x) => sharp(x).removeAlpha().resize(Math.round(size[0] / 5)).blur(1.2).raw().toBuffer()));
        is(createHash('md5').update(a).digest('hex') !== createHash('md5').update(b).digest('hex'), 'compared a picture with itself');
        let sum = 0;
        for (let i = 0; i < a.length; i++) sum += Math.abs(a[i] - b[i]);
        const mean = sum / a.length;
        is(mean < 3, `mean difference ${mean.toFixed(2)} of 255`);
        await Promise.all([still.context.close(), live.context.close()]);
        return `mean difference ${mean.toFixed(2)} of 255`;
      });
  },

  async home(check) {
    const { page, context, log } = await open('/');
    const apart = () => figure(page, /^(Take it apart|Put it together)$/);
    await check('VANTA comes apart once, when it is seen, and its button puts it together', async () => {
      await page.waitForSelector('main header [data-live] canvas', { timeout: 20_000 });
      await bring(page, '#work [class*="_figure"]');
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
      // the first screen keeps the last picture of it
      same(await page.locator('main header canvas').count(), 1, 'pictures left on the first screen');
      is(apart, '');
    });
    await check('it is put away when nobody looks', async () => {
      await bring(page, '#services');
      await page.waitForTimeout(2700);
      same(await page.evaluate(() => document.querySelector('#work [data-live]') === null || document.querySelector('#work canvas').width <= 1), true, 'still drawing');
    });
    await check('back on the first screen it is there again', async () => {
      await to(page, 0);
      await until(async () => (await page.locator('main header [data-live] canvas').count()) === 1 && (await keys(page)).t === 6.75, 'not back');
    });
    await check('MARGIN shows itself in use, and can be paused', async () => {
      await bring(page, '#work [class*="_window"]');
      const v = page.locator('#work video');
      await until(() => v.evaluate((e) => !e.paused && e.currentTime > 0), 'it does not play');
      await page.locator('#work').getByRole('button', { name: 'Pause' }).click();
      await until(() => v.evaluate((e) => e.paused), 'still playing');
      is(await page.locator('#work').getByRole('button', { name: 'Play' }).isVisible(), 'no way to go on');
    });
    await check('both projects open from their buttons', async () => {
      for (const [name, path] of [['VANTA K75 HE', '/work/vanta'], ['MARGIN', '/work/margin']]) same(await page.getByRole('link', { name: `See the project ${name}` }).getAttribute('href'), path, name);
      is(/index\.html$/.test(await page.locator('#work').getByRole('link', { name: /Try the demo/ }).getAttribute('href')), 'no demo');
    });
    await check('the showreel plays, pauses and opens large', async () => {
      await bring(page, '#reel video, #reel picture');
      await until(() => page.locator('#reel video').first().evaluate((v) => !v.paused), 'it does not play');
      await page.locator('#reel').getByRole('button', { name: 'Pause' }).click();
      await until(() => page.locator('#reel video').first().evaluate((v) => v.paused), 'still playing');
      await page.getByRole('button', { name: 'Watch it large' }).click();
      const d = page.locator('dialog[open]');
      is(await d.locator('video[controls]').isVisible(), 'no player');
      is(await d.locator('track').count(), 'no text description');
      await page.keyboard.press('Escape');
      await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the dialog stays open');
    });
    await check('no film runs on without a way to stop it', async () => {
      const bad = await page.$$eval('main video[loop]', (all) => all.filter((v) => !v.closest('dialog') && ![...v.closest('section, article').querySelectorAll('button')].some((b) => /^(Pause|Play)$/.test(b.textContent))).map((v) => v.src));
      is(!bad.length, bad.join());
      is(await page.$$eval('main video:not([loop])', (all) => all.filter((v) => !v.closest('dialog')).every((v) => !(v.duration > 5))), 'a film without controls is longer than five seconds');
    });
    await check('all four services are open to read, each with a way to ask', async () => {
      await bring(page, '#services');
      for (const t of ['Interactive websites', '3D product visualization', 'Product animation', 'Digital experiences']) is(await page.getByRole('heading', { name: t }).isVisible(), `${t} hidden`);
      for (const t of ['WebGL development', 'Hard-surface modeling', 'Launch films', 'Interactive product demos']) is(await page.getByText(t, { exact: true }).isVisible(), `${t} hidden`);
      same(await page.locator('#services').getByRole('link', { name: /Ask about this/ }).count(), 4, 'links');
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
      for (const [id, name] of [['work', 'Work'], ['services', 'Services'], ['process', 'How we work'], ['studio', 'Studio']]) {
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
      await until(async () => { const b = await page.getByRole('heading', { name: 'Work', exact: true }).boundingBox(); return b && b.y > 60 && b.y < 500; }, 'not at the work');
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
      await bring(page, figure(page, /^(Take it apart|Put it together)$/));
      await until(async () => (await time()) === 21, 'it stays closed');
      await page.getByRole('button', { name: 'Put it together' }).click();
      await until(async () => (await time()) === 17.2, 'it stays open');
    });
    await check('it changes its colour, also when two are chosen quickly', async () => {
      await bring(page, figure(page, 'Obsidian'));
      await until(async () => (await time()) === 26.95, 'not there');
      const pressed = () => page.locator('[aria-pressed="true"]').allInnerTexts();
      same((await pressed()).join(), 'Obsidian', 'chosen');
      await page.getByRole('button', { name: 'Chalk' }).click();
      await page.getByRole('button', { name: 'Cobalt' }).click();
      same((await pressed()).join(), 'Cobalt', 'chosen');
      await until(async () => (await keys(page)).edition === 2, 'not cobalt in the end');
    });
    await check('every picture keeps its own colour, and shows what it showed before', async () => {
      await bring(page, figure(page, 'Take it apart'));
      await until(async () => (await keys(page)).t === 17.2 && (await keys(page)).edition === 0, 'the closed keyboard is not black');
      await bring(page, figure(page, 'Obsidian'));
      await until(async () => (await keys(page)).t === 26.95 && (await keys(page)).edition === 2, 'the chosen colour is gone');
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
        for (const alt of [/^The whole keyboard on a dark floor/, /^One switch of the keyboard, cut open/, 'The keyboard in the edition Obsidian.']) is(await p.getByAltText(alt).first().isVisible(), `${alt} is missing`);
        if (how.js === false) return;
        await p.getByRole('button', { name: 'Take it apart' }).click();
        await until(() => p.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
        await p.getByRole('button', { name: 'Chalk' }).click();
        await until(() => p.getByAltText('The keyboard in the edition Chalk.').evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of Chalk');
        is(!plain.log.errors.length, plain.log.errors.join(' | '));
      });
      await plain.context.close();
    }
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
      is(!/we have your brief|thank you|sent successfully/i.test(await page.locator('main').innerText()), 'claims success');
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
      for (let i = 0; i < 26; i++) {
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
      const order = ['See our work', 'See the project VANTA', 'See the project MARGIN', 'Watch it large', 'Ask about this: Interactive'].map((n) => names.indexOf(n));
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
      for (const l of ['Work', 'Services', 'How we work', 'Studio', 'Start a project']) is(await d.getByRole('link', { name: l, exact: true }).isVisible(), `${l} missing`);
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
    await check('"See our work" leads to the work every time', () => every(page.locator('main header').getByRole('link', { name: 'See our work' }), 'work'));
    for (const [name, id] of [['Work', 'work'], ['Services', 'services'], ['How we work', 'process'], ['Studio', 'studio']]) await check(`"${name}" in the bar works every time`, () => every(bar.getByRole('link', { name, exact: true }), id));
    await check('the name in the bar leads to the top every time', () => every(bar.getByRole('link', { name: 'BuildFlux, home' }), 'top'));
    await context.close();
  },

  /** On a computer nothing is larger than what can be seen at once: pictures, films, projects with their words, the end of the page. */
  async whole(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const [w, h] of [[2560, 1300], [1920, 950], [1815, 841], [1536, 730], [1440, 900], [1366, 650], [1280, 720], [1024, 768]])
      for (const p of ['/', '/work/vanta', '/work/margin'])
        await check(`every part of ${p} fits the window at ${w} × ${h}`, async () => {
          await page.setViewportSize({ width: w, height: h });
          await page.goto(BASE + p, { waitUntil: 'load' });
          await page.waitForTimeout(250);
          const large = await page.evaluate(() => {
            const seen = innerHeight - document.querySelector('nav[aria-label="Main"]').offsetHeight;
            const parts = [...document.querySelectorAll('[class*="_frame"], [class*="_box"], [class*="_window"], [class*="_phones"], figure picture, #work article, footer')].map((e) => [e.getBoundingClientRect().height, `${e.tagName} ${e.closest('article, section, figure')?.querySelector('h2, h3, figcaption')?.textContent ?? ''}`]);
            const reel = document.querySelector('#reel');
            if (reel) {
              const b = ['h2', '[class*="_frame"]', 'button'].map((s) => reel.querySelector(s).getBoundingClientRect());
              parts.push([Math.max(...b.map((x) => x.bottom)) - Math.min(...b.map((x) => x.top)), 'the showreel with its title and buttons']);
            }
            return parts.filter(([high]) => high > seen + 1).map(([high, what]) => `${what} (${Math.round(high)} of ${seen})`);
          });
          is(!large.length, large.join(', '));
        });
    await context.close();
  },

  /** Large type has large invisible boxes. They must not lie on a link. */
  async reach(check) {
    const { page, context } = await open('/', { motion: 'reduce' });
    for (const p of [...PAGES, '/nowhere'])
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
    for (const p of PAGES) {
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

  /** On the first screen, words stand on a picture. They must not stand on the product, or on each other. */
  async collisions(check) {
    const { page, context } = await open('/', { graphics: false });
    // the invitation belongs to the live keyboard, and has to have room as well
    await page.addStyleTag({ content: '[class*="_live"]{visibility:visible!important}' });
    for (const [w, h] of [[2560, 1440], [1920, 1080], [1920, 940], [1536, 730], [1440, 900], [1366, 657], [1280, 800], [1024, 768], [1024, 1366], [768, 1024], [430, 932], [390, 844], [390, 664], [375, 812], [360, 640], [320, 568]]) {
      await check(`the first screen at ${w} × ${h}`, async () => {
        await page.setViewportSize({ width: w, height: h });
        await to(page, 0);
        await page.waitForTimeout(200);
        const found = await page.evaluate(async () => {
          const hero = document.querySelector('main header');
          const wall = hero.querySelector('[class*="_wall"]');
          const { width: W, height: H } = hero.getBoundingClientRect();
          // the mask knows where the keyboard is
          const style = getComputedStyle(wall);
          const img = new Image();
          img.src = style.maskImage.match(/url\("?([^")]+)/)[1];
          await img.decode();
          const c = Object.assign(document.createElement('canvas'), { width: 400, height: Math.round((400 * img.height) / img.width) });
          const g = c.getContext('2d', { willReadFrequently: true });
          g.drawImage(img, 0, 0, c.width, c.height);
          const a = g.getImageData(0, 0, c.width, c.height).data;
          const still = hero.querySelector('picture img').getBoundingClientRect();
          const [across, middle] = [still.left + still.width / 2, still.top + still.height / 2 - hero.getBoundingClientRect().top];
          const scale = style.maskSize === 'cover' ? Math.max(W / img.width, H / img.height) : still.width / img.width;
          const board = (x, y) => {
            const u = Math.floor((((x - across) / scale + img.width / 2) / img.width) * c.width);
            const v = Math.floor((((y - middle) / scale + img.height / 2) / img.height) * c.height);
            return u >= 0 && v >= 0 && u < c.width && v < c.height && a[(v * c.width + u) * 4 + 3] < 128;
          };
          const lines = (e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            // letters are lower than the box they stand in
            return [...r.getClientRects()].filter((b) => b.width > 1).map((b) => [b.left, b.top + b.height * 0.18, b.right, b.bottom - b.height * 0.14]);
          };
          const texts = { headline: lines(hero.querySelector('h1')), text: lines(hero.querySelector('h1 + div p')), buttons: [...hero.querySelectorAll('h1 + div a')].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; }), invitation: [...hero.querySelectorAll('[class*="_live"] span')].filter((e) => e.checkVisibility()).flatMap(lines) };
          const name = [...hero.querySelectorAll('svg')].filter((e) => e.checkVisibility()).map((e) => e.getBoundingClientRect()).map((b) => [b.left, b.top, b.right, b.bottom]);
          const bad = [];
          const hit = (p, q) => p[0] < q[2] - 1 && q[0] < p[2] - 1 && p[1] < q[3] - 1 && q[1] < p[3] - 1;
          const all = Object.entries({ ...texts, name });
          for (const [i, [n, boxes]] of all.entries()) {
            for (const [m, others] of all.slice(i + 1)) if (boxes.some((p) => others.some((q) => hit(p, q)))) bad.push(`${n} on ${m}`);
            if (n === 'name') continue;
            if (boxes.some(([l, t, r, b]) => { for (let x = l; x <= r; x += 4) for (let y = t; y <= b; y += 4) if (board(x, y)) return true; return false; })) bad.push(`${n} on the keyboard`);
          }
          return { bad, texts: Object.values(texts).map((t) => t.length > 0).join(), board: board(W / 2, H / 2 - H * 0.04) || board(W * 0.4, H * 0.4) };
        });
        is(found.board, 'the keyboard was not found');
        is(/^true,true,true/.test(found.texts), 'texts were not found');
        is(!found.bad.length, found.bad.join(', '));
      });
    }
    await context.close();
  },

  async calm(check) {
    const { page, context, log } = await open('/', { motion: 'reduce' });
    await check('nothing is live, and nothing moves by itself', async () => {
      same(await page.locator('canvas, :not(dialog) > video').count(), 0, 'canvases and films');
      for (const id of ['work', 'reel', 'services', 'process', 'studio']) await bring(page, `#${id}`, 250);
      const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length + [...document.querySelectorAll('video')].filter((v) => !v.paused).length);
      same(n, 0, 'running animations');
    });
    await check('the name is complete', async () => {
      await to(page, 0);
      same(await page.evaluate(() => [...document.querySelectorAll('[data-shape="wide"] path')].filter((p) => +getComputedStyle(p).fillOpacity < 1).length), 0, 'dark letters');
    });
    await check('the keyboard can still be taken apart', async () => {
      await page.getByRole('button', { name: 'Take it apart' }).click();
      await until(() => page.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  async plain(check) {
    const TEXTS = ['We make', 'We design and build interactive websites', 'Our own concept projects', 'A magnetic keyboard', 'A review tool for design teams', 'Four things you can order', 'Everything happens in writing', 'BuildFlux is an independent creative studio'];
    const off = await open('/', { js: false, wait: 200 });
    await check('without JavaScript the home page can be read', async () => {
      const t = await off.page.locator('main').innerText();
      for (const s of TEXTS) is(t.includes(s), `missing ${s}`);
      is(await off.page.locator('main header picture img').isVisible(), 'no picture');
      same(await off.page.evaluate(() => [...document.querySelectorAll('[data-shape="wide"] path')].filter((p) => +getComputedStyle(p).fillOpacity < 1).length), 0, 'dark letters');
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
      await check(`${what} the pictures stay, and nobody is told to type`, async () => {
        await until(() => page.evaluate(() => document.querySelectorAll('[data-shape="wide"] [data-lit]').length === 10), 'the name is not complete');
        same(await page.locator('[data-live]').count(), 0, 'live pictures');
        is(!(await page.getByText('This keyboard is live 3D').first().isVisible()), 'it says that it is live');
        await page.getByRole('button', { name: 'Take it apart' }).click();
        await until(() => page.getByAltText(/^The keyboard taken apart/).evaluate((e) => +getComputedStyle(e.parentElement).opacity > 0.98), 'no picture of the inside');
        is(!log.errors.length, log.errors.join(' | '));
      });
    await flat.context.close();
    await weak.context.close();
  },

  async loading(check) {
    let release;
    const held = new Promise((r) => (release = r));
    const slow = await open('/', { wait: 700, chunks: async (route) => { await held; await route.continue().catch(() => {}); } });
    const dark = (page) => page.evaluate(() => [...document.querySelectorAll('[data-shape="wide"] path')].filter((p) => +getComputedStyle(p).fillOpacity < 1).length);
    await check('before the scripts arrive the first screen is complete', async () => {
      is(await slow.page.getByRole('heading', { level: 1 }).isVisible(), 'no headline');
      is(await slow.page.locator('main header picture img').evaluate((e) => e.complete && e.naturalWidth > 0), 'no picture');
      is(await slow.page.locator('main header').getByRole('link', { name: 'See our work' }).isVisible(), 'no button');
    });
    await check('the name does not wait for them longer than three seconds', async () => until(async () => (await dark(slow.page)) === 0, 'it stays dark'));
    await check('and when they do arrive, the keyboard comes alive', async () => {
      release();
      await slow.page.waitForSelector('main header [data-live] canvas', { timeout: 20_000 });
    });
    await slow.context.close();

    const broken = await open('/', { wait: 1500, chunks: (route) => route.abort() });
    await check('if they never arrive, the page can be read and used', async () => {
      same(await broken.page.evaluate(() => document.documentElement.dataset.motion), 'off', 'motion');
      for (const t of ['We make', 'Our own concept projects', 'Four things you can order', 'Everything happens in writing']) is(await broken.page.getByText(t).first().isVisible(), `${t} hidden`);
      is(await broken.page.getByAltText(/^The keyboard taken apart|^The whole keyboard/).first().isVisible(), 'no picture of VANTA');
      await broken.page.getByRole('link', { name: 'See the project MARGIN' }).click();
      await broken.page.waitForURL('**/work/margin');
    });
    await broken.context.close();
  },

  async axe(check) {
    const source = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    for (const [path, motion, places] of [['/', 'no-preference', ['main header', '#work', '#reel', '#services', '#process', 'footer']], ['/', 'reduce', ['main']], ['/work/vanta', 'no-preference', ['main', 'main [aria-pressed]']], ['/work/vanta', 'reduce', ['main']], ['/work/margin', 'no-preference', ['main', '[aria-labelledby="live-title"]']], ['/contact', 'reduce', ['main']], ['/nowhere', 'reduce', ['main']]]) {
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

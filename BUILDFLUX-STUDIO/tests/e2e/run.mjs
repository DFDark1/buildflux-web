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
/** Asks again until the answer is yes. This machine can be busy, and a visitor would not mind 200 ms either. */
const until = async (ask, message) => {
  for (let i = 0; i < 50; i++) {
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

  async title(check) {
    const { page, context, log } = await open('/', { wait: 2600 });
    const wall = () => page.$eval('[data-title-stage] [class*="_wall"]', (e) => e.style.clipPath);
    const paths = () => page.$$eval('[data-title-stage] > svg path', (p) => p.map((x) => x.getAttribute('d')).join('|'));
    await check('the live sculpture takes over', async () => same(await page.$eval('[data-title-stage]', (e) => e.dataset.webgl), 'on', 'webgl'));
    await check('the opening ends open', async () => {
      await page.waitForFunction(() => document.querySelector('[data-title-stage]').dataset.phase === 'live');
    });
    await check('it comes to rest by itself', async () => {
      // drawn on the processor, frames are slow and the springs with them, so this waits longer than a visitor
      let last = '';
      for (let i = 0; i < 28; i++) {
        const now = await paths();
        if (now === last) return;
        last = now;
        await page.waitForTimeout(900);
      }
      throw new Error('still moving');
    });
    await check('letters make room while the sculpture turns', async () => {
      const box = await page.locator('[data-title-stage] > svg').boundingBox();
      await page.mouse.move(box.width * 0.2, 400);
      const before = await paths();
      await page.mouse.down();
      await page.mouse.move(box.width * 0.2 + 170, 400, { steps: 6 });
      await page.waitForTimeout(500);
      const during = await paths();
      await page.mouse.up();
      is(before !== during, 'nothing moved');
    });
    await check('the button turns it too', async () => {
      await page.waitForTimeout(2500);
      const before = await paths();
      await page.getByRole('button', { name: 'Turn the B' }).click();
      await page.waitForTimeout(500);
      is(before !== (await paths()), 'nothing moved');
    });
    const at = async (y) => {
      await to(page, y);
      await page.waitForTimeout(700);
      return wall();
    };
    await check('scrolling back is exact', async () => {
      const a = [await at(500), await at(900), await at(1300)];
      const b = [await at(1300), await at(900), await at(500)].reverse();
      same(b.join(), a.join(), 'wall');
      return a.join(' → ');
    });
    await check('the campaign scene arrives with its comments', async () => {
      await to(page, 2300);
      await until(() => page.getByRole('heading', { name: 'A better way to see feedback.' }).isVisible(), 'no headline');
      await until(() => page.getByText('The brass works. Keep it exactly here.').isVisible(), 'no comment');
      const pin = page.getByRole('button', { name: /comment by Ines Duarte/i });
      await until(async () => ((await pin.boundingBox())?.width ?? 0) > 30, 'the pins do not appear');
      // pins sway with the sculpture, so there is no moment at which they stand still
      await pin.click({ force: true });
      await until(() => page.getByText('It would carry the eye around the turn.').isVisible(), 'the second comment did not open');
    });
    await check('jumping to #work lands in the scene', async () => {
      await to(page, 0);
      await page.getByRole('navigation', { name: 'Main' }).getByRole('link', { name: 'Work' }).click();
      await until(() => page.getByRole('link', { name: 'Read the case study of MARGIN' }).isVisible(), 'scene not visible');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  async home(check) {
    const { page, context, log } = await open('/', { wait: 1200 });
    const bring = async (sel, extra = 0) => {
      await page.evaluate(([s, e]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY + e * innerHeight, behavior: 'instant' }), [sel, extra]);
      await page.waitForTimeout(900);
    };
    await check('a sliver brings its world', async () => {
      await bring('[aria-labelledby="worlds-title"] [data-clear]');
      await page.getByRole('button', { name: /Show OFFSET/ }).click();
      await page.waitForFunction(() => document.querySelectorAll('[aria-labelledby="worlds-title"] li')[2].hasAttribute('data-on'));
    });
    await check('only one world is open at a time', async () => same(await page.locator('[aria-labelledby="worlds-title"] li[data-on]').count(), 1, 'open worlds'));
    await check('the ident runs once and rests', async () => {
      await page.getByRole('button', { name: /Show STUDIO 08/ }).click();
      await page.waitForFunction(() => document.querySelectorAll('[aria-labelledby="worlds-title"] li')[3].hasAttribute('data-on'));
      const shot = () => page.$eval('[aria-labelledby="worlds-title"] canvas', (c) => c.toDataURL().length + c.toDataURL().slice(-400));
      await page.waitForTimeout(1200);
      const early = await shot();
      await page.waitForTimeout(400);
      is(early !== (await shot()), 'it does not run');
      await page.waitForTimeout(4600);
      const late = await shot();
      await page.waitForTimeout(500);
      same(await shot(), late, 'picture');
    });
    await check('the reel loop can be paused', async () => {
      await bring('[aria-label="Studio reel"]', 1.6);
      const b = page.getByRole('button', { name: 'Pause' }).first();
      await b.click();
      is(await page.getByRole('button', { name: 'Resume' }).isVisible(), 'still says Pause');
      await until(() => page.$eval('[aria-label="Studio reel"] video', (v) => v.paused), 'still playing');
    });
    await check('the reel opens with controls and closes with Escape', async () => {
      await page.getByRole('button', { name: 'Play the reel' }).click();
      const d = page.locator('dialog[open]');
      is(await d.locator('video[controls]').isVisible(), 'no player');
      is(await d.locator('track').count(), 'no text description');
      await page.keyboard.press('Escape');
      await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the dialog stays open');
    });
    await check('services open one at a time, from the keyboard', async () => {
      await bring('#services');
      const b = page.getByRole('button', { name: /3D product/ });
      await b.focus();
      await page.keyboard.press('Enter');
      same(await b.getAttribute('aria-expanded'), 'true', 'expanded');
      same(await page.locator('#services [aria-expanded="true"]').count(), 1, 'open rows');
      is(await page.getByText('Hard-surface modeling').isVisible(), 'capabilities hidden');
    });
    await check('process steps follow the scroll and can be chosen', async () => {
      await bring('[aria-labelledby="process-title"]', 1.4);
      same(await page.locator('[aria-current="step"]').innerText(), 'Create', 'step');
      await page.getByRole('button', { name: 'Deliver' }).click();
      await page.waitForFunction(() => document.querySelector('[aria-current="step"]')?.textContent === 'Deliver');
    });
    await check('3D is taken down when it is far away', async () => {
      await bring('footer');
      await page.waitForTimeout(500);
      const n = await page.locator('canvas').count();
      is(n <= 3, `${n} canvases`);
      same(await page.locator('[aria-labelledby="process-title"] canvas').count() > 0 && (await page.evaluate(() => document.querySelector('[aria-labelledby="process-title"]').getBoundingClientRect().bottom < -innerHeight)), false, 'process canvas left behind');
    });
    await check('the bar yields on the way down and returns on the way up', async () => {
      await bring('#services', 0.4);
      const y = await page.evaluate(() => scrollY);
      await to(page, y + 240);
      await until(async () => (await page.locator('nav[aria-label="Main"]').boundingBox()).y < -40, 'still there');
      await to(page, y + 100);
      await until(async () => Math.round((await page.locator('nav[aria-label="Main"]').boundingBox()).y) === 0, 'did not return');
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
    await check('from the scene into the case study', async () => {
      await to(page, 2300);
      await until(() => page.evaluate(() => Boolean(document.querySelector('[class*="scene"][data-on]'))), 'the scene does not arrive');
      await page.waitForTimeout(900);
      // where the page really is when it is left: Playwright may scroll a little to reach the link
      await page.exposeFunction('leaving', (y) => (left = y));
      await page.evaluate(() => addEventListener('click', () => window.leaving(scrollY), { capture: true, once: true }));
      await page.getByRole('link', { name: 'Read the case study of MARGIN' }).click();
      await page.waitForURL('**/work/margin');
      await page.waitForTimeout(1200);
      same(await page.evaluate(() => Math.round(scrollY)), 0, 'scroll');
      is(await page.getByRole('heading', { level: 1, name: 'MARGIN' }).isVisible(), 'no title');
    });
    await check('Back restores the page and the position', async () => {
      await to(page, 3000);
      await page.waitForTimeout(400);
      await page.goBack();
      await page.waitForURL(BASE + '/');
      await page.waitForTimeout(1500);
      const y = await page.evaluate(() => scrollY);
      is(left > 2000 && Math.abs(y - left) < 3, `left at ${left}, came back to ${y}`);
      is(await page.getByRole('link', { name: 'Read the case study of MARGIN' }).isVisible(), 'scene not back');
      return `at ${Math.round(y)} px`;
    });
    await check('Forward goes back in, where it was left', async () => {
      await page.goForward();
      await page.waitForURL('**/work/margin');
      await page.waitForTimeout(1200);
      const y = await page.evaluate(() => scrollY);
      is(Math.abs(y - 3000) < 6, `at ${y}`);
    });
    await check('a reload keeps the page', async () => {
      await page.reload({ waitUntil: 'load' });
      await page.waitForTimeout(600);
      is(await page.getByRole('heading', { level: 1, name: 'MARGIN' }).count(), 'gone');
    });
    await check('a service link arrives with its box ticked', async () => {
      await page.goto(`${BASE}/`, { waitUntil: 'load' });
      await page.evaluate(() => document.querySelector('#services').scrollIntoView({ behavior: 'instant' }));
      await page.waitForTimeout(700);
      await page.getByRole('link', { name: 'Ask about this' }).first().click();
      await page.waitForURL('**/contact?service=websites');
      await until(() => page.getByLabel('Website development').isChecked(), 'not ticked');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  async case(check) {
    const { page, context, log } = await open('/work/margin', { wait: 1200 });
    const bring = async (sel, extra = 0) => {
      await page.evaluate(([s, e]) => scrollTo({ top: document.querySelector(s).getBoundingClientRect().top + scrollY + e * innerHeight, behavior: 'instant' }), [sel, extra]);
      await page.waitForTimeout(900);
    };
    await check('it says that MARGIN is a concept', async () => is(await page.getByText('Self-initiated concept, 2026').isVisible(), 'not stated'));
    await check('the model turns and the pin stays on it', async () => {
      await bring('[aria-label="One comment in four places"]', 0.6);
      const pin = () => page.$eval('[class*="modelPin"]', (e) => e.style.transform);
      await page.waitForFunction(() => document.querySelector('[class*="modelPin"]').style.transform, null, { timeout: 8000 });
      const a = await pin();
      await page.getByRole('button', { name: 'Turn it' }).click();
      await page.waitForTimeout(700);
      is(a !== (await pin()), 'the pin did not move');
    });
    await check('the revision follows the scroll, there and back', async () => {
      const done = () => page.locator('[aria-labelledby="revision-title"] [data-done]').count();
      await bring('[aria-labelledby="revision-title"]', 0.2);
      const before = await done();
      await page.evaluate(() => { const r = document.querySelector('[aria-labelledby="revision-title"]').getBoundingClientRect(); scrollTo({ top: r.bottom + scrollY - innerHeight, behavior: 'instant' }); });
      await page.waitForTimeout(700);
      const after = await done();
      await bring('[aria-labelledby="revision-title"]', 0.2);
      same([before, after, await done()].join(), '0,4,0', 'changes made');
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
    await check('the live product starts inside the page', async () => {
      await bring('[aria-labelledby="live-title"]');
      await page.getByRole('button', { name: 'Start it here' }).click();
      const app = page.frameLocator('iframe');
      await app.getByRole('button', { name: /Approve/ }).first().waitFor({ timeout: 12_000 });
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();
  },

  /** The keyboard: its scene on the home page, its case study, and the hands of the visitor. */
  async vanta(check) {
    const { page, context, log } = await open('/');
    const state = () => page.evaluate(() => window.buildfluxKeyboard?.state);
    const held = async () => (await state()).held.sort().join();
    const down = async (sel, windows) => page.evaluate(([q, v]) => scrollTo({ top: document.querySelector(q).getBoundingClientRect().top + scrollY + v * innerHeight, behavior: 'instant' }), [sel, windows]);
    /** the second of the film that is shown once the camera has arrived */
    const second = async () => {
      await page.waitForTimeout(120);
      await until(async () => {
        const s = await state();
        return s && Math.abs(s.t - s.goal) < 0.004;
      }, 'the film does not come to rest');
      return (await state()).t;
    };
    const SCENE = '[aria-labelledby="project-vanta"]';
    const words = () => page.locator(`${SCENE} [data-on]`).count();

    await check('nothing of the keyboard is loaded at the top of the home page', async () => {
      same(await page.evaluate(() => performance.getEntriesByType('resource').filter((r) => /k75\.glb|ltc\.bin/.test(r.name)).length), 0, 'files');
    });
    await check('the light comes on with the scroll, and goes out again', async () => {
      await down(SCENE, 1);
      await page.waitForSelector(`${SCENE} [data-live]`, { timeout: 20_000 });
      const early = await second();
      same(await words(), 0, 'words before the light');
      await down(SCENE, 3);
      const late = await second();
      is(early > 1 && early < 3.5 && late > 6.7, `seconds ${early} and ${late}`);
      await until(async () => (await words()) > 0, 'the words do not appear');
      await down(SCENE, 1);
      is(Math.abs((await second()) - early) < 0.02, 'not the same moment on the way back');
      await down(SCENE, 3.2);
      await second();
    });
    await check('keys go down with typing and come up again', async () => {
      await page.keyboard.down('KeyB');
      await page.keyboard.down('Shift');
      await until(async () => (await held()) === 'B,LShift', 'not held');
      await page.keyboard.up('KeyB');
      await page.keyboard.up('Shift');
      await until(async () => (await held()) === '', 'still held');
    });
    await check('keys give way under the mouse', async () => {
      const seen = new Set();
      for (let x = 260; x < 1200; x += 60) {
        await page.mouse.move(x, 180 + (x - 260) * 0.27);
        await page.waitForTimeout(30);
        seen.add(await held());
      }
      seen.delete('');
      is(seen.size >= 9, `only ${[...seen].join(' ')}`);
      await page.mouse.move(700, 880);
      await until(async () => (await held()) === '', 'a key stays down');
    });
    await check('the case study opens with the live keyboard, and there is only one', async () => {
      await page.getByRole('link', { name: 'Read the case study of VANTA' }).click();
      await page.waitForURL('**/work/vanta');
      await page.waitForSelector('header [data-live] canvas', { timeout: 20_000 });
      same(await page.locator('canvas').count(), 1, 'canvases');
      same(await page.getByRole('heading', { level: 1 }).innerText().then((t) => t.replace(/\s+/g, ' ').trim()), 'VANTA K75 HE', 'name');
      is(await page.getByText('Self-initiated concept, 2026').isVisible(), 'not called a concept');
    });
    const FILM = '[aria-labelledby="film-title"]';
    const text = (t) => page.getByRole('heading', { name: t }).evaluate((e) => +getComputedStyle(e.parentElement).opacity);
    await check('scrolling is the time of the film, there and back', async () => {
      await down(FILM, 0);
      const seconds = [];
      for (const v of [0.05, 3, 6.6, 10, 6.6, 0.05]) {
        await down(FILM, v);
        seconds.push(await second());
      }
      const [a, b, c, d, e, f] = seconds;
      is(a < 7 && b > 11 && c > 19 && c < 22 && d > 26, `seconds ${seconds.map((x) => x.toFixed(1))}`);
      is(Math.abs(c - e) < 0.02 && Math.abs(a - f) < 0.02, 'not the same moments on the way back');
    });
    await check('each scene shows its own text', async () => {
      for (const [bar, title] of [['Scene 1, Magnetic switch', 'Nothing touches.'], ['Scene 2, Inside', 'Eleven layers, eight screws.'], ['Scene 3, Editions', 'Three editions.']]) {
        await page.getByRole('button', { name: bar }).click();
        await until(async () => (await text(title)) > 0.98, `${title} stays hidden`);
        const others = await Promise.all(['Now take it apart.', 'Nothing touches.', 'Eleven layers, eight screws.', 'Three editions.'].filter((t) => t !== title).map(text));
        is(Math.max(...others) === 0, `another text next to ${title}`);
      }
    });
    await check('the cut switch goes down with K and with the pointer', async () => {
      await page.getByRole('button', { name: 'Scene 1, Magnetic switch' }).click();
      await until(async () => (await text('Nothing touches.')) > 0.98, 'not there');
      await second();
      await page.keyboard.down('KeyK');
      await until(async () => (await held()) === 'K', 'K does nothing');
      await page.keyboard.up('KeyK');
      await until(async () => (await held()) === '', 'K stays down');
      await page.mouse.move(1000, 500);
      await page.waitForTimeout(80);
      same(await held(), '', 'held without a click');
      await page.mouse.down();
      await until(async () => (await held()) === 'K', 'a click does nothing');
      await page.mouse.up();
      await until(async () => (await held()) === '', 'stays down');
    });
    await check('an edition can be chosen from the keyboard, and Tab brings the film along', async () => {
      await page.getByRole('button', { name: 'Cobalt' }).focus();
      await until(async () => (await text('Three editions.')) > 0.98, 'the film stays where it was');
      await page.keyboard.press('Enter');
      await until(async () => (await state()).edition === 2 && (await page.getByRole('button', { name: 'Cobalt' }).getAttribute('aria-pressed')) === 'true', 'not cobalt');
    });
    await check('the film can be skipped, and does not cover what follows', async () => {
      await page.getByRole('link', { name: 'Skip the film' }).click();
      await page.waitForTimeout(500);
      const top = await page.evaluate(() => {
        const h = [...document.querySelectorAll('h2')].find((e) => e.textContent === 'Complete on the inside').getBoundingClientRect();
        const hit = document.elementFromPoint(h.left + 20, h.top + 10);
        return [h.top > 0 && h.top < innerHeight, hit?.textContent.startsWith('Complete')];
      });
      same(top.join(), 'true,true', 'next section on screen, not covered');
    });
    await check('typing on another page is left alone', async () => {
      await page.getByRole('link', { name: /Start a project/ }).last().click();
      await page.waitForURL('**/contact');
      await page.waitForTimeout(1500);
      await page.getByLabel('Your name').pressSequentially('Robin');
      same(await page.getByLabel('Your name').inputValue(), 'Robin', 'name');
      same(await held(), '', 'keys held');
    });
    await check('no errors, no other hosts', async () => {
      is(!log.errors.length, log.errors.join(' | '));
      is(!log.hosts.size, [...log.hosts].join());
    });
    await context.close();

    const phone = await open('/work/vanta', { size: [390, 844], touch: true });
    await check('on a phone a finger presses a key, and the page still scrolls', async () => {
      await phone.page.waitForSelector('header [data-live]', { timeout: 20_000 });
      is(await phone.page.getByText('Tap a key.').isVisible(), 'no invitation');
      const keys = () => phone.page.evaluate(() => window.buildfluxKeyboard.state.held.join());
      const cdp = await phone.context.newCDPSession(phone.page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 270, y: 440 }] });
      await until(async () => (await keys()) !== '', 'nothing goes down');
      for (let y = 430; y > 200; y -= 20) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 270, y }] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await until(async () => (await keys()) === '', 'a key stays down');
      is((await phone.page.evaluate(() => scrollY)) > 60, 'the page did not move');
    });
    await phone.context.close();

    for (const [what, how] of [['without motion', { motion: 'reduce' }], ['without a graphics card', { graphics: false, wait: 1200 }], ['without JavaScript', { js: false, wait: 300 }]]) {
      const plain = await open('/work/vanta', how);
      await check(`${what} there are pictures and all texts, one below the other`, async () => {
        same(await plain.page.locator('canvas').count(), 0, 'canvases');
        // without scripts nobody has said yet whether there is a graphics card, so the words wait in their pinned places
        if (how.js === false) return is((await plain.page.locator(FILM).innerText()).includes('Eleven layers'), 'texts missing');
        let last = -1;
        for (const t of ['Now take it apart.', 'Nothing touches.', 'Eleven layers, eight screws.', 'Three editions.']) {
          const h = plain.page.getByRole('heading', { name: t });
          is(await h.isVisible(), `${t} hidden`);
          const { y } = await h.boundingBox();
          is(y > last, `${t} out of order`);
          last = y;
        }
        await plain.page.getByRole('button', { name: 'Chalk' }).click();
        await until(async () => plain.page.getByAltText('The keyboard in the Chalk edition.').isVisible(), 'no picture of Chalk');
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
      const t = await page.getByLabel('Preview of your brief').innerText();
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
    await check('focus reaches the campaign scene and brings the scroll along', async () => {
      await page.evaluate(() => document.querySelector('a[href="/contact"]').focus());
      await to(page, 0);
      for (let i = 0; i < 9 && !/case study/.test(await focused()); i++) await page.keyboard.press('Tab');
      is(/case study/.test(await focused()), `stopped at ${await focused()}`);
      await page.waitForTimeout(1500);
      is(await page.evaluate(() => scrollY > innerHeight), 'did not scroll');
      is(await page.locator(':focus').isVisible(), 'focused link is hidden');
    });
    await check('focus is always marked', async () => {
      await page.getByRole('link', { name: 'Services' }).first().focus();
      await page.keyboard.press('Tab');
      const o = await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle);
      is(o !== 'none', 'no outline');
    });
    await context.close();
  },

  async phone(check) {
    const { page, context, log } = await open('/', { size: [390, 844], touch: true, wait: 1800 });
    await check('the menu opens, holds focus and closes', async () => {
      await page.getByRole('button', { name: 'Menu' }).tap();
      const d = page.getByRole('dialog', { name: 'Menu' });
      is(await d.isVisible(), 'closed');
      await page.waitForTimeout(700);
      for (const l of ['Work', 'Services', 'Studio', 'Contact']) is(await d.getByRole('link', { name: l, exact: true }).isVisible(), `${l} missing`);
      await page.keyboard.press('Escape');
      await until(async () => !(await d.isVisible()), 'still open');
    });
    await check('a menu link goes there and closes the menu', async () => {
      await page.getByRole('button', { name: 'Menu' }).tap();
      await page.waitForTimeout(700);
      await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Services', exact: true }).tap();
      await until(async () => (await page.locator('dialog[open]').count()) === 0, 'the menu stays open');
      await until(async () => Math.abs((await page.locator('#services').boundingBox()).y) < 140, 'not at services');
    });
    await check('a service opens with a tap', async () => {
      const b = page.getByRole('button', { name: /Product animation/ });
      await b.tap();
      await until(async () => (await b.getAttribute('aria-expanded')) === 'true', 'not expanded');
    });
    await check('the sculpture turns with a finger while the page still scrolls', async () => {
      await to(page, 0);
      await page.waitForTimeout(600);
      same(await page.$eval('[data-title-stage] [class*="grab"]', (e) => getComputedStyle(e).touchAction), 'pan-y', 'touch-action');
    });
    await check('targets are large enough for fingers', async () => {
      const small = await page.evaluate(() => [...document.querySelectorAll('a[href], button, input, textarea')]
        .filter((e) => e.checkVisibility() && !e.closest('dialog') && !e.closest('[aria-hidden="true"]') && !e.closest('[inert]'))
        
        // the layout size: a pin that is just growing in is not a small target
        .map((e) => ({ t: (e.textContent || e.name || '').trim().slice(0, 24), r: { width: Math.max(e.offsetWidth, e.getBoundingClientRect().width), height: Math.max(e.offsetHeight, e.getBoundingClientRect().height) } }))
        .filter(({ r, t }) => r.width && (r.height < 24 || r.width < 24) && !/@/.test(t)).map((x) => `${x.t} ${Math.round(x.r.width)}×${Math.round(x.r.height)}`));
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

  async sizes(check) {
    const { page, context, log } = await open('/', { motion: 'no-preference' });
    for (const p of PAGES) {
      await page.goto(BASE + p, { waitUntil: 'load' });
      for (const [w, h] of VIEWPORTS) {
        await check(`${p} at ${w} × ${h}`, async () => {
          await page.setViewportSize({ width: w, height: h });
          await to(page, 0);
          await page.waitForTimeout(260);
          // type that changes its width with the layout needs a moment
          await page.waitForFunction(() => !document.getAnimations().some((x) => x instanceof CSSTransition && x.playState === 'running'), null, { timeout: 4000 }).catch(() => {});
          let worst = await overflow(page);
          const total = await page.evaluate(() => document.documentElement.scrollHeight);
          for (const f of [0.25, 0.5, 0.75, 1]) {
            await to(page, (total - h) * f);
            await page.waitForTimeout(60);
            worst = Math.max(worst, await overflow(page));
          }
          same(worst, 0, 'sideways overflow');
          // headings must fit the screen they are on
          const cut = await page.evaluate(() => [...document.querySelectorAll('h1, h2, h3, main p')].filter((e) => {
            // something inside a closed scene cannot be seen, wherever it is
            for (let q = e; q; q = q.parentElement) if (/100%/.test(getComputedStyle(q).clipPath)) return false;
            return true;
          }).filter((e) => e.checkVisibility() && !e.closest('[aria-hidden="true"]')).filter((e) => {
            const r = document.createRange();
            r.selectNodeContents(e);
            const b = r.getBoundingClientRect();
            return b.width > 0 && !e.closest('[data-inside], [class*="words"]') && (b.right > innerWidth + 1 || b.left < -6);
          }).map((e) => e.textContent.slice(0, 30)));
          is(!cut.length, `cut off: ${cut.join(' | ')}`);
        });
      }
    }
    await check('no errors', async () => is(!log.errors.length, [...new Set(log.errors)].join(' | ')));
    await context.close();
  },

  /** Things that stand in one scene must not stand on each other. Overflow does not notice that. */
  async collisions(check) {
    const { page, context } = await open('/');
    for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024], [430, 932], [375, 812], [360, 640], [320, 568]]) {
      await check(`campaign and process at ${w} × ${h}`, async () => {
        await page.setViewportSize({ width: w, height: h });
        await to(page, h * 2.5);
        await page.waitForFunction(() => document.querySelector('[class*="scene"][data-on]'), null, { timeout: 8000 });
        await page.waitForTimeout(2300);
        // as wide as the words are, as high as their line
        const box = (selector, words = true) => page.evaluate(([q, t]) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ visibilityProperty: true })).map((e) => {
          const outer = e.getBoundingClientRect();
          if (!t) return [outer.left, outer.top, outer.right, outer.bottom].map(Math.round);
          // only words that can be seen, not the ones for screen readers
          const rects = [];
          const words = document.createTreeWalker(e, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest('.sr-only') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
          for (let n = words.nextNode(); n; n = words.nextNode()) {
            const r = document.createRange();
            r.selectNodeContents(n);
            rects.push(...r.getClientRects());
          }
          return [Math.min(...rects.map((r) => r.left)), outer.top, Math.max(...rects.map((r) => r.right)), outer.bottom].map(Math.round);
        }), [selector, words]);
        const apart = (a, b, what) => {
          for (const x of a) for (const y of b) is(x[2] <= y[0] || y[2] <= x[0] || x[3] <= y[1] || y[3] <= x[1], `${what}: ${x} and ${y}`);
        };
        const S = '[data-title-stage]';
        const [links, hint, name, pins, line] = await Promise.all([box(`${S} h2 ~ div a`), box(`${S} > button[data-on] span`), box(`${S} [data-heading]`), box(`${S} [data-pin] > button`, false), box(`${S} [data-headline] > span`)]);
        same([links, hint.slice(0, 1), name, pins, line].map((x) => x.length).join(), '2,1,1,3,3', 'links, hint, name, pins, lines');
        apart(links, hint, 'links and hint');
        apart(pins, name, 'pin and project name');
        apart(pins, line, 'pin and headline');
        const V = '[aria-labelledby="project-vanta"]';
        await page.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); scrollTo({ top: r.bottom + scrollY - innerHeight - 40, behavior: 'instant' }); }, V);
        await page.waitForFunction((q) => document.querySelector(`${q} [data-live]`) && document.querySelector(`${q} [data-on]`), V, { timeout: 15_000 });
        await page.waitForTimeout(1500);
        const [project, invite, claim, link] = await Promise.all([box(`${V} [data-on] > p:first-of-type`), box(`${V} [data-on] > p:last-of-type`), box(`${V} h2 > span:not(.sr-only)`), box(`${V} [data-on] a`)]);
        same([project, invite, claim, link].map((x) => x.length).join(), '1,1,2,1', 'project, invitation, claim, link');
        apart(project, [...invite, ...claim], 'name of the project');
        apart(link, [...invite, ...claim], 'link');
        apart(invite, claim, 'invitation and claim');
        await page.evaluate(() => { const r = document.querySelector('[aria-labelledby="process-title"] > div').getBoundingClientRect(); scrollTo({ top: r.bottom + scrollY - innerHeight - 40, behavior: 'instant' }); });
        await page.waitForFunction(() => document.querySelector('[aria-labelledby="process-title"] [data-words][data-on] h3')?.textContent === 'Deliver', null, { timeout: 10_000 });
        await page.locator('[aria-labelledby="process-title"] [data-words][data-on] h3').waitFor();
        await page.waitForTimeout(700);
        const P = '[aria-labelledby="process-title"]';
        const [formats, labels, words] = await Promise.all([box(`${P} ul[data-on] li`, false), box(`${P} [data-head] button`), box(`${P} [data-words][data-on] h3`)]);
        same([formats, labels, words].map((x) => x.length).join(), '4,4,1', 'pictures, labels, headings');
        apart(formats, labels, 'pictures and labels');
        apart(formats, words, 'pictures and heading');
      });
    }
    await context.close();
  },

  async calm(check) {
    const { page, context, log } = await open('/', { motion: 'reduce' });
    await check('nothing is pinned or live', async () => {
      same(await page.locator('[data-title-stage] canvas').count(), 0, 'canvases');
      same(await page.$eval('[data-title-stage]', (e) => getComputedStyle(e).position), 'relative', 'position');
    });
    await check('both scenes, all worlds and all steps can be read', async () => {
      for (const t of ['We make', 'A better way', 'Motion ident', 'Eighty-two keys.', 'You send a written brief', 'You receive the agreed files']) is(await page.getByText(t).first().isVisible(), `${t} hidden`);
    });
    await check('nothing keeps moving by itself', async () => {
      await page.waitForTimeout(600);
      const n = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length + [...document.querySelectorAll('video')].filter((v) => !v.paused).length);
      same(n, 0, 'running animations');
    });
    await check('no errors', async () => is(!log.errors.length, log.errors.join(' | ')));
    await context.close();
  },

  async plain(check) {
    const off = await open('/', { js: false, wait: 200 });
    await check('without JavaScript the home page can be read', async () => {
      const t = await off.page.locator('main').innerText();
      for (const s of ['We make', 'A better way', 'Eighty-two keys.', 'MARGIN needed', 'What you can commission', 'BuildFlux is an independent']) is(t.includes(s), `missing ${s}`);
      is(await off.page.locator('[data-title-stage] picture img').first().isVisible(), 'no still picture');
    });
    await off.page.goto(`${BASE}/contact`);
    await check('without JavaScript there is still an address', async () => is(await off.page.locator('main a[href^="mailto:"]').first().isVisible(), 'none'));
    await off.context.close();

    const flat = await open('/', { wait: 1200, init: () => {
      const real = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (kind, ...rest) { return /webgl/.test(kind) ? null : real.call(this, kind, ...rest); };
    } });
    await check('without WebGL the still pictures take over', async () => {
      same(await flat.page.$eval('[data-title-stage]', (e) => e.dataset.webgl), 'off', 'state');
      is(await flat.page.locator('[data-title-stage] picture img').first().isVisible(), 'no still');
      await flat.page.getByRole('heading', { name: 'A better way to see feedback.' }).scrollIntoViewIfNeeded();
      is(await flat.page.getByRole('link', { name: 'Read the case study of MARGIN' }).isVisible(), 'scene missing');
    });
    await check('and there are no errors', async () => is(!flat.log.errors.length, flat.log.errors.join(' | ')));
    await flat.context.close();

    const weak = await open('/', { wait: 1200, graphics: false });
    await check('a computer without a graphics card gets the stills, not a slideshow', async () => {
      same(await weak.page.$eval('[data-title-stage]', (e) => e.dataset.webgl), 'off', 'title');
      await weak.page.evaluate(() => { const r = document.querySelector('[aria-labelledby="process-title"]').getBoundingClientRect(); scrollTo({ top: r.top + scrollY + innerHeight * 1.2, behavior: 'instant' }); });
      await weak.page.waitForTimeout(1500);
      is(await weak.page.getByAltText('The line has become seven tubes in grey clay.').isVisible(), 'no still for Create');
      is(!weak.log.errors.length, weak.log.errors.join(' | '));
    });
    await weak.context.close();
  },

  async loading(check) {
    const closed = (page) => page.evaluate(() => [...document.querySelectorAll('[data-title-stage] h2 > span')].every((e) => /100%/.test(getComputedStyle(e).clipPath)));
    let release;
    const held = new Promise((r) => (release = r));
    const slow = await open('/', { wait: 900, chunks: async (route) => { await held; await route.continue().catch(() => {}); } });
    await check('before the scripts arrive there are lines, and nothing of the next scene', async () => {
      same(await slow.page.$eval('[data-title-stage]', (e) => e.dataset.phase), 'lines', 'phase');
      is(await closed(slow.page), 'the words of the campaign scene are on the title');
      is(await slow.page.getByRole('heading', { level: 1 }).isVisible(), 'no headline');
    });
    await check('if they take long, the finished title is shown', async () => {
      await slow.page.waitForFunction(() => document.querySelector('[data-title-stage]').dataset.phase === 'still', null, { timeout: 6000 });
      is(await slow.page.locator('[data-title-stage] picture img').first().isVisible(), 'no still picture');
    });
    await check('and when they do arrive, everything comes alive', async () => {
      release();
      await slow.page.waitForFunction(() => document.querySelector('[data-title-stage]').dataset.webgl === 'on', null, { timeout: 12_000 });
      same(await slow.page.$eval('[data-title-stage]', (e) => e.dataset.phase), 'live', 'phase');
    });
    await slow.context.close();

    const broken = await open('/', { wait: 1500, chunks: (route) => route.abort() });
    await check('if they never arrive, the page stands still and can be read', async () => {
      same(await broken.page.evaluate(() => document.documentElement.dataset.motion), 'off', 'motion');
      same(await broken.page.$eval('[data-title-stage]', (e) => e.dataset.phase), 'still', 'phase');
      const [a, b] = await Promise.all(['We make', 'A better way'].map(async (t) => broken.page.getByText(t).first().boundingBox()));
      is(b.y > a.y + a.height, 'scenes overlap');
      for (const t of ['MARGIN needed', 'Eighty-two keys.', 'You send a written brief', 'BuildFlux is an independent']) is(await broken.page.getByText(t).first().isVisible(), `${t} hidden`);
    });
    await broken.context.close();
  },

  async axe(check) {
    const source = await readFile(require.resolve('axe-core/axe.min.js'), 'utf8');
    for (const [path, motion, scrolls] of [['/', 'no-preference', [0, 2300, 4300]], ['/', 'reduce', [0]], ['/work/vanta', 'no-preference', [0, 5200, 9000, 13400]], ['/work/vanta', 'reduce', [0]], ['/work/margin', 'reduce', [0]], ['/contact', 'reduce', [0]], ['/nowhere', 'reduce', [0]]]) {
      const { page, context } = await open(path, { motion, wait: 1800 });
      await page.evaluate(source);
      for (const y of scrolls)
        await check(`${path} ${motion === 'reduce' ? 'without motion' : `at ${y} px`}`, async () => {
          await to(page, y);
          await page.waitForTimeout(1500);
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

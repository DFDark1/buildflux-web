/**
 * What one animation frame costs the main thread: scrolling through each part of the site, and each
 * of the keyboard's animations.
 *
 *   BASE=http://localhost:3000 node tests/perf/frames.mjs [scene ...]
 *
 * A frame at 60 per second has 16.7 ms for everything. The graphics card's share is not included:
 * without one it cannot be measured, so no frame rate is claimed here.
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const STEPS = 90;
/** [page, name, what is scrolled through, or the button that starts an animation] */
const SCENES = [
  ['/', 'first screen', { scroll: 'main header' }],
  ['/', 'work', { scroll: '#work' }],
  ['/', 'showreel', { scroll: '#reel' }],
  ['/', 'services', { scroll: '#services' }],
  ['/', 'how it works and who does it', { scroll: '#process' }],
  ['/', 'the end', { scroll: 'footer' }],
  ['/work/vanta', 'light, playing', { press: 'Switch it on' }],
  ['/work/vanta', 'switch, playing', { press: 'Play again' }],
  ['/work/vanta', 'taken apart, playing', { press: 'Put it together' }],
  ['/work/vanta', 'colour wave, playing', { press: 'Chalk' }],
  ['/work/margin', 'whole page', { scroll: 'article' }],
];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rows = [];
const only = process.argv.slice(2);
for (const [path, name, { scroll, press }] of SCENES.filter((x) => !only.length || only.some((o) => x[1].includes(o)))) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.addInitScript(() => { window.buildfluxInsist = 'draft'; });
  await page.goto(BASE + path, { waitUntil: 'load' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  let a;
  let frames;
  if (scroll) {
    const [from, to] = await page.evaluate((s) => {
      const r = document.querySelector(s).getBoundingClientRect();
      return [Math.max(0, r.top + scrollY - innerHeight * 0.5), r.bottom + scrollY - innerHeight * 0.5];
    }, scroll);
    await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), from);
    await page.waitForTimeout(2600);
    a = await read();
    // one step per frame, like a wheel
    frames = await page.evaluate(([y0, y1, n]) => new Promise((done) => {
      let i = 0;
      const step = () => {
        scrollTo({ top: y0 + ((y1 - y0) * i) / n, behavior: 'instant' });
        if (++i > n) done(n);
        else requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }), [from, to, STEPS]);
  } else {
    const button = page.getByRole('button', { name: press, exact: true });
    const place = page.locator('[class*="_figure"]').nth({ 'Switch it on': 0, 'Play again': 1, 'Put it together': 2, Chalk: 3 }[press]);
    await place.evaluate((e) => scrollTo({ top: e.getBoundingClientRect().top + scrollY - 60, behavior: 'instant' }));
    await page.waitForTimeout(6000);
    await button.click();
    await page.waitForTimeout(300);
    a = await read();
    frames = await page.evaluate(() => new Promise((done) => {
      let n = 0;
      const end = performance.now() + 1500;
      const step = (t) => (t > end ? done(n) : (n++, requestAnimationFrame(step)));
      requestAnimationFrame(step);
    }));
  }
  const b = await read();
  const per = (k) => +(((b[k] - a[k]) * 1000) / frames).toFixed(2);
  rows.push({ scene: `${path} ${name}`, 'script ms': per('ScriptDuration'), 'style ms': per('RecalcStyleDuration'), 'layout ms': per('LayoutDuration') });
  await page.context().close();
}
await browser.close();
console.table(rows);
await mkdir('tests/output', { recursive: true });
await writeFile('tests/output/frames.json', JSON.stringify(rows, null, 1));

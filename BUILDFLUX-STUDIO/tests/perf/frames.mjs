/**
 * What one animation frame costs the main thread while scrolling, section by section.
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
const SCENES = [
  ['/', 'opening to campaign', '[data-title]'],
  ['/', 'picture strip', '[aria-labelledby="worlds-title"]'],
  ['/', 'keyboard lights up', '[aria-labelledby="project-vanta"]'],
  ['/', 'reel', '[aria-label="Studio reel"]'],
  ['/', 'services', '#services'],
  ['/', 'process', '[aria-labelledby="process-title"]'],
  ['/', 'studio and closing', '#studio'],
  ['/work/vanta', 'keyboard film', '[aria-labelledby="film-title"]'],
  ['/work/margin', 'revision', '[aria-labelledby="revision-title"]'],
];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rows = [];
const only = process.argv.slice(2);
for (const [path, name, selector] of SCENES.filter((s) => !only.length || only.some((o) => s[1].includes(o)))) {
  const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  await page.addInitScript(() => { window.buildfluxInsist = 'draft'; });
  await page.goto(BASE + path, { waitUntil: 'load' });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Performance.enable');
  const read = async () => Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
  const [from, to] = await page.evaluate((s) => {
    const r = document.querySelector(s).getBoundingClientRect();
    return [r.top + scrollY - innerHeight * 0.3, r.bottom + scrollY - innerHeight];
  }, selector);
  await page.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), from);
  await page.waitForTimeout(1800);
  const a = await read();
  // one step per frame, like a wheel
  await page.evaluate(([y0, y1, n]) => new Promise((done) => {
    let i = 0;
    const step = () => {
      scrollTo({ top: y0 + ((y1 - y0) * i) / n, behavior: 'instant' });
      if (++i > n) done();
      else requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }), [from, to, STEPS]);
  const b = await read();
  const per = (k) => +(((b[k] - a[k]) * 1000) / STEPS).toFixed(2);
  rows.push({ scene: name, 'script ms': per('ScriptDuration'), 'style ms': per('RecalcStyleDuration'), 'layout ms': per('LayoutDuration') });
  await page.context().close();
}
await browser.close();
console.table(rows);
await mkdir('tests/output', { recursive: true });
await writeFile('tests/output/frames.json', JSON.stringify(rows, null, 1));

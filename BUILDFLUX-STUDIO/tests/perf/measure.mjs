/**
 * Loading and responsiveness of a running production build, measured in Chromium.
 *
 *   BASE=http://localhost:3000 node tests/perf/measure.mjs [runs] [desktop | phone]
 *
 * "phone" emulates a mid-range phone on a slow mobile network the way Lighthouse does: processor
 * four times slower, 1.6 Mbit/s, 150 ms round trip. It is an emulation and not a real phone.
 * A machine without a graphics card gets pictures instead of the live keyboard, and that is what is
 * measured when this runs on one. LIVE=1 insists on the live scenes. The processor then draws them,
 * which takes far longer than a graphics card, so only layout shift and script time mean something.
 */
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';

const { chromium } = createRequire(import.meta.url)('playwright');
const BASE = process.env.BASE ?? 'http://localhost:3000';
const RUNS = Number(process.argv[2] ?? 3);
const DEVICES = {
  desktop: { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, cpu: 1, down: 10_000, rtt: 40 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, cpu: 4, down: 1_600, rtt: 150 },
};
const PAGES = ['/', '/work/vanta', '/work/aurel', '/work/margin', '/services/product-animation', '/contact'];
const median = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];

const observe = () => {
  const m = (window.__m = { lcp: 0, lcpWhat: '', cls: 0, shifts: [], long: 0, inp: 0, events: [] });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => {
    m.lcp = e.startTime;
    m.lcpWhat = `${e.element?.tagName ?? '?'} ${(e.element?.textContent ?? '').trim().slice(0, 30) || (e.url ?? '').split('/').pop()}`;
  })).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => {
    if (e.hadRecentInput) return;
    m.cls += e.value;
    m.shifts.push(`${e.value.toFixed(4)} ${[...e.sources].map((s) => s.node?.className?.toString().slice(0, 40) || s.node?.nodeName).join(',')}`);
  })).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => (m.long += Math.max(0, e.duration - 50)))).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver((l) => l.getEntries().forEach((e) => {
    if (!e.interactionId) return;
    m.inp = Math.max(m.inp, e.duration);
    m.events.push(`${e.name} ${e.duration}`);
  })).observe({ type: 'event', buffered: true, durationThreshold: 16 });
};

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const rows = [];
for (const [device, d] of Object.entries(DEVICES).filter(([name]) => !process.argv[3] || process.argv[3] === name)) {
  for (const path of PAGES) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const { cpu, down, rtt, ...options } = d;
      const context = await browser.newContext(options);
      const page = await context.newPage();
      const cdp = await context.newCDPSession(page);
      await cdp.send('Network.enable');
      await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: rtt, downloadThroughput: (down * 1000) / 8, uploadThroughput: (down * 1000) / 16 });
      await cdp.send('Emulation.setCPUThrottlingRate', { rate: cpu });
      let bytes = 0;
      let requests = 0;
      cdp.on('Network.loadingFinished', (e) => ((bytes += e.encodedDataLength), requests++));
      await page.addInitScript(observe);
      if (process.env.LIVE) await page.addInitScript(() => { window.buildfluxInsist = true; });
      await page.goto(BASE + path, { waitUntil: 'load' });
      await page.waitForTimeout(device === 'phone' ? 3500 : 1500);
      const first = { bytes, requests, ...(await page.evaluate(() => ({ lcp: window.__m.lcp, lcpWhat: window.__m.lcpWhat, tbt: window.__m.long, fcp: performance.getEntriesByName('first-contentful-paint')[0]?.startTime ?? 0, loadCls: window.__m.cls }))) };
      // through the page, then some use
      const height = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < height; y += options.viewport.height * 0.9) {
        await page.evaluate((v) => scrollTo({ top: v, behavior: 'instant' }), y);
        await page.waitForTimeout(90);
      }
      if (path === '/') {
        await page.getByRole('button', { name: /^(Take it apart|Put it together)$/ }).click();
        await page.waitForTimeout(250);
        await page.locator('#reel').getByRole('button', { name: 'Pause' }).click();
      } else if (path === '/contact') {
        await page.getByLabel('Product animation').check({ force: true });
        await page.getByLabel('Your name').pressSequentially('Robin Example', { delay: 25 });
      } else {
        // the line of the comparison, or from link to link where a project has none
        const line = page.locator('input[type="range"]').first();
        const compares = await line.count();
        if (compares) await line.focus();
        for (let k = 0; k < 5; k++) await page.keyboard.press(compares ? 'ArrowLeft' : 'Tab');
      }
      await page.waitForTimeout(500);
      runs.push({ ...first, ...(await page.evaluate(() => ({ cls: window.__m.cls, inp: window.__m.inp, shifts: window.__m.shifts }))) });
      await context.close();
    }
    const m = (k) => median(runs.map((r) => r[k]));
    const row = {
      device, path, FCP: Math.round(m('fcp')), LCP: Math.round(m('lcp')), 'LCP element': runs[0].lcpWhat, CLS: +Math.max(...runs.map((r) => r.cls)).toFixed(4), INP: Math.round(m('inp')), TBT: Math.round(m('tbt')),
      KB: Math.round(m('bytes') / 1000), requests: m('requests'),
    };
    rows.push(row);
    if (row.CLS > 0.01) console.log(`${device} ${path} shifts`, runs[0].shifts.slice(0, 6));
  }
}
await browser.close();
console.table(rows);
await mkdir('tests/output', { recursive: true });
await writeFile(`tests/output/perf${process.argv[3] ? `-${process.argv[3]}` : ''}.json`, JSON.stringify(rows, null, 1));

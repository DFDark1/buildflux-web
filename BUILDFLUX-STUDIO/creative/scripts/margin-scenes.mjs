/**
 * MARGIN's website and its program for the pictures of the services, photographed on the copy of the
 * demo: what matters stands in the middle, and nothing of it is cut off in the shapes that these
 * pictures have on the first screen. And the program's board: since the 08 on it was corrected (see
 * documentation/architecture.md), MARGIN's own picture of it is out of date.
 *
 *   BASE=http://localhost:3000 node creative/scripts/margin-scenes.mjs [name ...]
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const only = process.argv.slice(2);
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

const program = async (page) => {
  await page.getByRole('button', { name: 'Open full screen' }).first().click();
  await page.waitForTimeout(700);
};
/**
 * The sculpture in 3D, turned a little to the left; `away`: seen from one step further back. Without the
 * hint in the corner, which the pictures would cut off.
 */
const model = async (page, away = false) => {
  await page.addStyleTag({ content: '.model-hint { display: none }' });
  await program(page);
  await page.getByRole('button', { name: /3D/ }).first().click();
  await page.waitForSelector('.model canvas', { timeout: 60_000 });
  await page.waitForTimeout(3000);
  const box = await page.locator('.model').boundingBox();
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(x - (40 * i) / 12, y);
    await page.waitForTimeout(60);
  }
  await page.waitForTimeout(400);
  await page.mouse.up();
  if (away) await page.getByRole('button', { name: 'Move away' }).click();
  await page.evaluate(() => document.activeElement?.blur());
  await page.mouse.move(2, 300);
  await page.waitForTimeout(4000);
};
const scenes = {
  // a square window: headline, and the sculpture in the middle below it. Scrolled down a little, so that
  // the whole sculpture fits, and so large that the text below begins outside a place of 1.21 : 1. The
  // picture goes on below the first screen of the website
  'ui-hero-centre': { window: [1400, 1400], scale: 9 / 7, scroll: 38, high: 1820, widths: [400, 800, 1200, 1800] },
  // for low windows. In this shape the website puts the sculpture beside the headline
  'ui-hero-wide': { window: [1440, 960], scale: 1.25, widths: [400, 800, 1200, 1800] },
  // without the bar at the top: on the first screen only half of it would be seen
  'ui-model': { window: [1000, 860], scale: 2, top: 52, high: 808, widths: [400, 800, 1200, 2000], prepare: (page) => model(page) },
  'ui-model-wide': { window: [1000, 625], scale: 2.88, widths: [480, 800, 1200, 1800, 2880], prepare: (page) => model(page) },
  // for low windows on the first screen
  'ui-model-low': { window: [1000, 719], scale: 1.8, top: 52, high: 667, widths: [400, 800, 1200, 1800], prepare: (page) => model(page, true) },
  'ui-board': {
    window: [1600, 1000], scale: 2, widths: [800, 1200, 1800, 2400],
    prepare: async (page) => {
      await program(page);
      await page.getByRole('button', { name: /^All projects/ }).first().click();
    },
  },
};
const file = 'src/content/media/margin.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
for (const [name, { window: [w, h], scale, scroll = 0, top = scroll, high = h, widths, prepare }] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  await page.goto(`${BASE}/live/margin/index.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1500);
  await prepare?.(page);
  await page.evaluate((y) => window.scrollTo(0, y), scroll);
  await page.waitForTimeout(1500);
  const shot = sharp(await page.screenshot({ fullPage: high > h, clip: { x: 0, y: top, width: w, height: high } })).removeAlpha();
  await page.close();
  await Promise.all(
    widths.flatMap((x) => [
      shot.clone().resize({ width: x }).avif({ quality: 60, effort: 4, chromaSubsampling: '4:4:4' }).toFile(`public/projects/margin/${name}-${x}.avif`),
      shot.clone().resize({ width: x }).webp({ quality: 84 }).toFile(`public/projects/margin/${name}-${x}.webp`),
    ]),
  );
  manifest[name] = { w: Math.round(w * scale), h: Math.round(high * scale), widths, color: name === 'ui-board' ? '#f1f1ec' : '#1a2df0' };
  console.log(name);
}
await browser.close();
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

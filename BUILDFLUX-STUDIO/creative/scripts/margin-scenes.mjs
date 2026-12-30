/**
 * Two moments of MARGIN in black and white, for the pictures of the services: its website with the
 * program running in it, and the program by itself. MARGIN's own blue is loud beside the other
 * pictures of the first screen, so these show the two pieces of work in it that have no blue. And its
 * board: since the 08 on it was corrected (see documentation/architecture.md), MARGIN's own picture of it is out of date.
 *
 *   BASE=http://localhost:3000 node creative/scripts/margin-scenes.mjs [name ...]
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const [W, H, WIDTHS] = [1440, 900, [480, 800, 1200, 1800, 2880]];
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

/** opens a piece of work in the program and closes the list beside it */
const choose = async (page, work) => {
  await page.getByRole('button', { name: new RegExp(`^${work}`) }).first().click();
  await page.waitForTimeout(900);
  await page.getByRole('button', { name: 'Collapse sidebar' }).first().click();
  await page.waitForTimeout(900);
};
const scenes = {
  'ui-use': async (page) => {
    const top = () => page.evaluate(() => {
      const heading = [...document.querySelectorAll('h2')].find((h) => /use it/.test(h.textContent));
      scrollTo(0, scrollY + heading.getBoundingClientRect().top - 90);
    });
    await top();
    await page.waitForTimeout(700);
    await choose(page, 'MONO');
    await top();
  },
  'ui-app-08': async (page) => {
    await page.getByRole('button', { name: 'Open full screen' }).first().click();
    await page.waitForTimeout(700);
    await choose(page, 'STUDIO 08');
  },
  'ui-board': async (page) => {
    await page.setViewportSize({ width: 1600, height: 1000 });
    await page.getByRole('button', { name: 'Open full screen' }).first().click();
    await page.waitForTimeout(700);
    await page.getByRole('button', { name: /^All projects/ }).first().click();
  },
};
const only = process.argv.slice(2);
const file = 'src/content/media/margin.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
for (const [name, prepare] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto(`${BASE}/live/margin/index.html`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1200);
  await prepare(page);
  await page.mouse.move(2, H / 2);
  await page.waitForTimeout(1500);
  const shot = sharp(await page.screenshot()).removeAlpha();
  const { width: w, height: h } = page.viewportSize();
  await page.close();
  const widths = name === 'ui-board' ? [800, 1200, 1800, 2400] : WIDTHS;
  await Promise.all(
    widths.flatMap((x) => [
      shot.clone().resize({ width: x }).avif({ quality: 60, effort: 4, chromaSubsampling: '4:4:4' }).toFile(`public/projects/margin/${name}-${x}.avif`),
      shot.clone().resize({ width: x }).webp({ quality: 84 }).toFile(`public/projects/margin/${name}-${x}.webp`),
    ]),
  );
  manifest[name] = { w: 2 * w, h: 2 * h, widths, color: '#f1f1ec' };
  console.log(name);
}
await browser.close();
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

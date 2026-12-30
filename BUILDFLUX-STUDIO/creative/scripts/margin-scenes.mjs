/**
 * MARGIN's website and its program for the pictures of the services, photographed on the copy of the
 * demo: what matters stands in the middle, and nothing of it is cut off in the shapes that these
 * pictures have on the first screen. And the program's board: since the 08 on it was corrected (see
 * documentation/architecture.md), MARGIN's own picture of it is out of date.
 *
 *   BASE=http://localhost:3000 STILLS=stills node creative/scripts/margin-scenes.mjs [name ...]
 *
 * In a square window the website's sculpture runs behind the headline, and in a low one its foot is cut
 * off. So for the two pictures of the website it is seen from further away, rendered from MARGIN's own
 * scene, which is not changed. The page around it is the real one.
 *
 *   export PYTHONDONTWRITEBYTECODE=1 SCENE=/path/to/portfolio-pieces/MARGIN/creative/blender/form03.py
 *   KV="--format herotall --t 1 --clean --spp 96 --width 1700"
 *   python $SCENE $KV --set aspect=1.1565 --set lens=67.5 --set x=-0.05 --set z=0.55 --out stills/below.png
 *   python $SCENE $KV --set aspect=1.8922 --set lens=54.57 --set x=3.864 --set z=0.676 --out stills/beside.png
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const STILLS = process.env.STILLS;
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
/**
 * MARGIN's page with another view of its sculpture. The scene prints where in the picture things are:
 * `turn` is the place of the pin, `box` the sculpture.
 */
const seen = ({ turn, box, comment }) => async (page) => {
  await page.addStyleTag({
    content: `.hero-art img { object-position: 50% 50% !important } .hero-light { display: none !important }
      .hero-work::before { height: 26% !important }${comment ? '' : ' .hero-card { visibility: hidden !important }'}`,
  });
  const touching = await page.evaluate(
    ([[x, y], [left, top, right, bottom]]) => {
      const f = document.querySelector('.hero-work').getBoundingClientRect();
      const pin = document.querySelector('.hero-pin');
      const p = pin.getBoundingClientRect();
      pin.style.translate = `${f.left + x * f.width - p.left}px ${f.top + y * f.height - p.bottom}px`;
      const it = { l: f.left + left * f.width, t: f.top + top * f.height, r: f.left + right * f.width, b: f.top + bottom * f.height };
      // the letters of a line end above the end of its box: with a g at nine tenths, without at eight
      const words = [['.line-page', 0.91], ['.line-work', 0.8]].map(([q, foot]) => {
        const r = document.querySelector(`.hero-title ${q} .line-in`).getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.top + r.height * foot };
      });
      const cards = [...document.querySelectorAll('.hero-card[data-show]')].filter((e) => getComputedStyle(e).visibility !== 'hidden').map((e) => e.getBoundingClientRect()).map((r) => ({ l: r.left, t: r.top, r: r.right, b: r.bottom }));
      return [...words, ...cards].some((w) => it.l < w.r && it.r > w.l && it.t < w.b && it.b > w.t);
    },
    [turn, box],
  );
  if (touching) throw new Error('The sculpture runs behind the headline or a comment.');
};
const scenes = {
  // a square window: the headline, and the whole sculpture in the middle below it, down to a place of
  // 1.36 : 1. Scrolled down a little, and the picture goes on below the first screen of the website
  'ui-hero-below': {
    window: [1400, 1400], scale: 9 / 7, scroll: 38, high: 1820, widths: [400, 800, 1200, 1800], art: 'below',
    prepare: seen({ turn: [0.39155, 0.441], box: [0.315, 0.19, 0.652, 0.706] }),
  },
  // for low windows and wide places, up to 1.8 : 1: the whole sculpture beside the second line
  'ui-hero-beside': {
    window: [1440, 988], scale: 1.25, scroll: 28, top: 0, high: 960, widths: [400, 800, 1200, 1800], art: 'beside',
    prepare: seen({ turn: [0.76283, 0.40068], box: [0.708, 0.073, 0.971, 0.748], comment: true }),
  },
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
for (const [name, { window: [w, h], scale, scroll = 0, top = scroll, high = h, widths, art, prepare }] of Object.entries(scenes)) {
  if (only.length && !only.includes(name)) continue;
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  if (art) {
    const still = await sharp(`${STILLS}/${art}.png`).removeAlpha().toColourspace('srgb').png().toBuffer();
    await page.route(/form03-hero(tall)?-\d+\.(avif|webp)/, (route) => route.fulfill({ body: still, contentType: 'image/png' }));
  }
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

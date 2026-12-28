/**
 * MARGIN's website in an almost square window, for the first screen of the home page. The wide
 * picture of it would lose the beginning of its headline there.
 *
 *   BASE=http://localhost:3000 node creative/scripts/margin-square.mjs
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
const [NAME, W, H, WIDTHS] = ['ui-hero-square', 900, 860, [400, 800, 1200]];

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
await page.goto(`${BASE}/live/margin/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const shot = sharp(await page.screenshot()).removeAlpha();
await browser.close();
await Promise.all(
  WIDTHS.flatMap((w) => [
    shot.clone().resize({ width: w }).avif({ quality: 58, effort: 4 }).toFile(`public/projects/margin/${NAME}-${w}.avif`),
    shot.clone().resize({ width: w }).webp({ quality: 82 }).toFile(`public/projects/margin/${NAME}-${w}.webp`),
  ]),
);
const file = 'src/content/media/margin.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
manifest[NAME] = { w: 2 * W, h: 2 * H, widths: WIDTHS, color: '#1a2df0' };
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log(NAME);

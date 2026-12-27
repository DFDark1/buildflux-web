/**
 * Pictures shown when a page is shared (1200 × 630).
 *
 *   BASE=http://localhost:3000 node creative/scripts/share.mjs <render folder> [project slug ...]
 *
 * The home page uses a frame of the reel's closing shot (creative/showreel/compose.mjs --draw).
 * Projects are photographed on the running site, without the navigation.
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const [frames, ...slugs] = process.argv.slice(2);
const BASE = process.env.BASE ?? 'http://localhost:3000';
await mkdir('public/share', { recursive: true });
const save = (img, name) => img.jpeg({ quality: 86, mozjpeg: true }).toFile(`public/share/${name}.jpg`);

await save(sharp(path.join(frames, 'name/055.png')).extract({ left: 0, top: 30, width: 1600, height: 840 }).resize(1200, 630), 'home');

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const slug of slugs) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto(`${BASE}/work/${slug}`, { waitUntil: 'networkidle' });
  await page.addStyleTag({ content: 'nav[aria-label="Main"] { display: none !important }' });
  await save(sharp(await page.screenshot()).resize(1200, 630), slug);
}
await browser.close();

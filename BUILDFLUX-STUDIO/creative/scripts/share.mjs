/**
 * Pictures shown when a page is shared (1200 × 630). Photographed on the running site, so they use
 * its type and its pictures.
 *
 *   BASE=http://localhost:3000 node creative/scripts/share.mjs [project slug ...]
 *
 * home.jpg shows the first screen of December 2026, with the keyboard in front of the name. That screen
 * is gone, so the picture cannot be made again from the site.
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
/** the project's picture: behind everything, or as a window that is cut by the lower edge */
const PICTURES = {
  vanta: { src: '/projects/vanta/hero-2880.webp', behind: true },
  // the free side of this photograph is on the left, where the words go
  aurel: { src: '/projects/aurel/hero-2880.webp', behind: true, ground: '#e8e0d5', text: '#1b1713', at: '100% 40%' },
  margin: { src: '/projects/margin/app-board-1712.webp' },
};
const wanted = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PICTURES);
await mkdir('public/share', { recursive: true });

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const name of wanted) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto(`${BASE}/work/${name}`, { waitUntil: 'networkidle' });
  await page.evaluate(async ({ src, behind, ground = behind ? '#000' : 'var(--cobalt)', text = '#fff', at = '50% 12%' }) => {
    const [title, kind] = ['h1', 'h1 + p'].map((q) => document.querySelector(q).textContent);
    document.body.innerHTML = `
      <div style="position:fixed;inset:0;overflow:hidden;background:${ground};color:${text};padding:46px 54px">
        ${behind ? `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${at}">` : `<img src="${src}" style="position:absolute;left:54px;top:252px;width:1092px;max-width:none">`}
        <h1 class="wide" style="position:relative;font-size:104px;line-height:.9;margin-left:-.04em;white-space:nowrap">${title}</h1>
        <p style="position:relative;margin-top:14px;font-size:34px;line-height:1.2;letter-spacing:-.02em">${kind}</p>
      </div>`;
    await Promise.all([...document.images].map((i) => i.decode()));
  }, PICTURES[name]);
  await page.waitForTimeout(400);
  await sharp(await page.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/share/${name}.jpg`);
  await page.close();
  console.log(name);
}
await browser.close();

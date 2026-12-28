/**
 * Pictures shown when a page is shared (1200 × 630). Photographed on the running site, so they use
 * its type and its pictures.
 *
 *   BASE=http://localhost:3000 node creative/scripts/share.mjs [home | project slug ...]
 */
import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const BASE = process.env.BASE ?? 'http://localhost:3000';
/** the project's picture: behind everything, or as a window that is cut by the lower edge */
const PICTURES = {
  vanta: { src: '/projects/vanta/hero-2880.webp', behind: true },
  margin: { src: '/projects/margin/app-board-1712.webp' },
};
const wanted = process.argv.length > 2 ? process.argv.slice(2) : ['home', ...Object.keys(PICTURES)];
await mkdir('public/share', { recursive: true });

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
for (const name of wanted) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto(name === 'home' ? BASE : `${BASE}/work/${name}`, { waitUntil: 'networkidle' });
  if (name === 'home') {
    await page.addStyleTag({
      content: `nav[aria-label="Main"], main header p, main header h1 + div { display: none !important }
        main header svg { top: 34px !important } main header h1 { font-size: 78px !important; white-space: nowrap }`,
    });
  } else {
    await page.evaluate(async ({ src, behind }) => {
      const [title, kind] = ['h1', 'h1 + p'].map((q) => document.querySelector(q).textContent);
      document.body.innerHTML = `
        <div style="position:fixed;inset:0;overflow:hidden;background:${behind ? '#000' : 'var(--cobalt)'};color:#fff;padding:46px 54px">
          ${behind ? `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 12%">` : `<img src="${src}" style="position:absolute;left:54px;top:252px;width:1092px;max-width:none">`}
          <h1 class="wide" style="position:relative;font-size:104px;line-height:.9;margin-left:-.04em;white-space:nowrap">${title}</h1>
          <p style="position:relative;margin-top:14px;font-size:34px;line-height:1.2;letter-spacing:-.02em">${kind}</p>
        </div>`;
      await Promise.all([...document.images].map((i) => i.decode()));
    }, PICTURES[name]);
  }
  await page.waitForTimeout(400);
  await sharp(await page.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/share/${name}.jpg`);
  await page.close();
  console.log(name);
}
await browser.close();

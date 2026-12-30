/**
 * Pictures shown when a page is shared (1200 × 630). Photographed on the running site, so they use
 * its type and its pictures.
 *
 *   BASE=http://localhost:3000 node creative/scripts/share.mjs [home] [project slug ...]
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
const wanted = process.argv.length > 2 ? process.argv.slice(2) : ['home', ...Object.keys(PICTURES)];
await mkdir('public/share', { recursive: true });

const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
/** The first screen without its bar and small print: in a link preview only large things can be read. */
async function firstScreen() {
  const first = document.querySelector('header[data-over]');
  document.body.replaceChildren(first);
  // the name and the sentence are so large that the pictures below are almost square: narrower ones would cut the products off
  first.style.cssText = 'height:630px;min-height:0;padding:40px 44px 40px;gap:26px';
  first.querySelector('svg').style.height = '150px';
  for (const e of first.querySelectorAll('p, li strong, li span')) e.remove();
  // this window is low, but the places of the pictures are square: not the pictures for low windows
  for (const e of first.querySelectorAll('source[media]')) e.remove();
  const words = first.querySelector('h1');
  words.style.cssText = 'font-size:92px;white-space:nowrap;grid-column:1/-1';
  for (const s of words.querySelectorAll('span')) s.style.display = 'inline';
  Object.assign(first.querySelector('ul').style, { gridTemplateRows: 'minmax(0,1fr)', columnGap: '16px' });
  for (const e of first.querySelectorAll('li, li a')) Object.assign(e.style, { gridRow: 'span 1', minHeight: 0 });
  await Promise.all([...document.images].map((i) => i.decode()));
}

/** A project's name and what it is, with its picture. */
async function project({ src, behind, ground = behind ? '#000' : 'var(--cobalt)', text = '#fff', at = '50% 12%' }) {
  const [title, kind] = ['h1', 'h1 + p'].map((q) => document.querySelector(q).textContent);
  document.body.innerHTML = `
    <div style="position:fixed;inset:0;overflow:hidden;background:${ground};color:${text};padding:46px 54px">
      ${behind ? `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${at}">` : `<img src="${src}" style="position:absolute;left:54px;top:252px;width:1092px;max-width:none">`}
      <h1 class="wide" style="position:relative;font-size:104px;line-height:.9;margin-left:-.04em;white-space:nowrap">${title}</h1>
      <p style="position:relative;margin-top:14px;font-size:34px;line-height:1.2;letter-spacing:-.02em">${kind}</p>
    </div>`;
  await Promise.all([...document.images].map((i) => i.decode()));
}

for (const name of wanted) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  await page.goto(name === 'home' ? BASE : `${BASE}/work/${name}`, { waitUntil: 'networkidle' });
  if (name === 'home') await page.evaluate(firstScreen);
  else await page.evaluate(project, PICTURES[name]);
  await page.waitForTimeout(400);
  await sharp(await page.screenshot()).resize(1200, 630).jpeg({ quality: 86, mozjpeg: true }).toFile(`public/share/${name}.jpg`);
  await page.close();
  console.log(name);
}
await browser.close();

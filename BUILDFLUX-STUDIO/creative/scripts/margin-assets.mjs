/**
 * Website copies of MARGIN: its built site, and its interface captures.
 *
 *   node creative/scripts/margin-assets.mjs <MARGIN project> <MARGIN dist> [--skip-captures]
 *
 * Reads the project, never writes to it. The built site goes to public/live/margin, where visitors
 * can use it. The project page shows the artwork from there, so nothing is stored twice.
 * Captures are encoded here. Sizes go to src/content/media/margin.json.
 */
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import sharp from 'sharp';

const [from, dist, flag] = process.argv.slice(2);
if (!from || !dist) throw new Error('Pass the MARGIN project and its dist folder.');
const out = path.resolve('public/projects/margin');
const live = path.resolve('public/live/margin');
await mkdir(out, { recursive: true });
await mkdir('src/content/media', { recursive: true });

await rm(live, { recursive: true, force: true });
await cp(dist, live, { recursive: true });

// keeps what creative/scripts/margin-app.mjs has added
const manifest = JSON.parse(await readFile('src/content/media/margin.json', 'utf8').catch(() => '{}'));
/** the pieces of MARGIN's artwork that the site shows itself */
const SHOWN = ['form03-landscape-v1', 'form03-landscape-v2', 'form03-loop', 'form03-macro', 'form03-portrait-v2', 'offset-poster-v2'];
const art = JSON.parse(await readFile(path.join(from, 'src/data/artwork.json'), 'utf8'));
for (const [name, a] of Object.entries(art)) {
  if (!SHOWN.includes(name)) continue;
  manifest[name] = { w: a.w, h: a.h, widths: a.widths, color: a.color, base: '/live/margin/artwork' };
}

const captures = {
  '01-desktop-hero': 'ui-hero',
  '02-annotation': 'ui-annotation',
  '08-application': 'ui-app',
  '09-application-3d': 'ui-app-3d',
  '10-application-board': 'ui-board',
  '13-mobile-hero': 'ui-mobile-hero',
  '15-mobile-comparison': 'ui-mobile-compare',
  '17-mobile-comments': 'ui-mobile-comments',
};
const jobs = [];
for (const [file, name] of Object.entries(captures)) {
  const src = sharp(path.join(from, 'documentation/captures', `${file}.jpg`));
  const { width, height } = await src.metadata();
  const widths = width < 1000 ? [390, 780] : [800, 1200, 1800, 2400];
  const { dominant } = await src.clone().resize(64).stats();
  const hex = `#${[dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
  manifest[name] = { w: width, h: height, widths, color: hex };
  if (flag === '--skip-captures') continue;
  for (const w of widths) {
    const file = path.join(out, `${name}-${w}`);
    jobs.push(() => src.clone().resize({ width: w }).avif({ quality: 56, effort: 3 }).toFile(`${file}.avif`));
    jobs.push(() => src.clone().resize({ width: w }).webp({ quality: 80 }).toFile(`${file}.webp`));
  }
}
sharp.concurrency(1);
await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 1) }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) await job();
}));

await writeFile('src/content/media/margin.json', `${JSON.stringify(manifest, null, 1)}\n`);
console.log(Object.keys(manifest).length, 'pictures,', path.relative('.', live));

/**
 * Encodes our own renders (creative/showreel/render.sh) for the site.
 *
 *   node creative/scripts/studio-assets.mjs <render output folder>
 */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const from = process.argv[2];
if (!from) throw new Error('Pass the folder the renders are in.');
const out = path.resolve('public/projects/studio');
await mkdir(out, { recursive: true });
const file = 'src/content/media/studio.json';
const manifest = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));

const stills = {
  'mono-cap': 'stills/cap-0.png',
  set: 'stills/set.png',
  // the first picture of the two films on the page, so that nothing jumps when they start
  reel: 'aurel-wheel/000.png',
  'reel-tall': 'tall-aurel-wheel/000.png',
};
sharp.concurrency(2);
for (const [name, src] of Object.entries(stills)) {
  const f = path.join(from, src);
  if (!(await access(f).then(() => true, () => false))) {
    console.log('missing', src);
    continue;
  }
  const img = sharp(f).removeAlpha();
  const { width, height } = await img.metadata();
  const widths = [640, 1200, 1800, 2400].filter((w) => w <= width);
  if (widths.at(-1) !== width && width > 640 && width < 2400) widths.push(width);
  await Promise.all(
    widths.flatMap((w) => [
      img.clone().resize({ width: w }).avif({ quality: 60, effort: 3 }).toFile(path.join(out, `${name}-${w}.avif`)),
      img.clone().resize({ width: w }).webp({ quality: 82 }).toFile(path.join(out, `${name}-${w}.webp`)),
    ]),
  );
  const { dominant } = await img.clone().resize(64).stats();
  manifest[name] = { w: width, h: height, widths, color: `#${[dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('')}` };
  console.log(name, width, height, widths.join(' '));
}
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

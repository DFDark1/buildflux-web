/**
 * The sculpture of MARGIN's key visual on its own, so the project's name can pass behind it.
 * The matte is the one the project exported for its pointer light (blue channel of the normals).
 *
 *   node creative/scripts/margin-cutout.mjs <MARGIN project>
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const from = path.join(process.argv[2] ?? '', 'creative/renders');
const key = sharp(path.join(from, 'form03-hero.jpg'));
const { width: W, height: H } = await key.metadata();

const { data, info } = await sharp(path.join(from, 'form03-hero-normals.jpg'))
  .extractChannel(2)
  .resize(W, H, { kernel: 'cubic' })
  .raw()
  .toBuffer({ resolveWithObject: true });
// the background is exactly zero; pull the edge in a little so no cobalt fringe is left
for (let i = 0; i < data.length; i++) data[i] = Math.max(0, Math.min(255, ((data[i] - 118) / 110) * 255));
const matte = await sharp(data, { raw: { width: info.width, height: info.height, channels: 1 } }).blur(0.6).raw().toBuffer();
const cut = await key.removeAlpha().joinChannel(matte, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();

const widths = [1200, 1800, W];
await Promise.all(
  widths.flatMap((w) => [
    sharp(cut).resize({ width: w }).avif({ quality: 56, effort: 3 }).toFile(`public/projects/margin/form03-hero-cut-${w}.avif`),
    sharp(cut).resize({ width: w }).webp({ quality: 80, alphaQuality: 90 }).toFile(`public/projects/margin/form03-hero-cut-${w}.webp`),
  ]),
);
const file = 'src/content/media/margin.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
manifest['form03-hero-cut'] = { w: W, h: H, widths, alpha: true };
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log('cutout', W, H);

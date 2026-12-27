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

const normals = await sharp(path.join(from, 'form03-hero-normals.jpg')).resize(W, H, { kernel: 'cubic' }).removeAlpha().raw().toBuffer();
const n = normals.length / (W * H);
// the background is exactly zero; pull the edge in a little so no cobalt fringe is left
const alpha = Buffer.alloc(W * H);
for (let i = 0; i < alpha.length; i++) alpha[i] = Math.max(0, Math.min(255, ((normals[i * n + 2] - 118) / 110) * 255));
// soften by hand, over a 3 × 3 neighbourhood: sharp would turn one channel into three
const matte = Buffer.from(alpha);
for (let y = 1; y < H - 1; y++)
  for (let x = 1; x < W - 1; x++) {
    const i = y * W + x;
    matte[i] = (alpha[i] * 4 + (alpha[i - 1] + alpha[i + 1] + alpha[i - W] + alpha[i + W]) * 2 + alpha[i - W - 1] + alpha[i - W + 1] + alpha[i + W - 1] + alpha[i + W + 1]) / 16;
  }
// no removeAlpha() here: sharp would apply it last and drop the matte again
const cut = await key.toColourspace('srgb').joinChannel(matte, { raw: { width: W, height: H, channels: 1 } }).png().toBuffer();

if ((await sharp(cut).stats()).channels[3]?.min !== 0) throw new Error('the cutout has no transparent parts');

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

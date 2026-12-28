/**
 * Pictures of VANTA K75 HE for the site.
 *
 *   node creative/scripts/vanta-assets.mjs <VANTA-K75 folder> <folder with the pictures of creative/scenes/vanta.py> [name ...]
 *
 * The five final pictures are the project's own. Further moments are rendered from its approved
 * scenes, and two pictures come from the live keyboard: the view on phones, which the live keyboard
 * takes over there, and the browser's half of the comparison.
 */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { openKeyboard } from './vanta-live.mjs';

const [project, stills, ...only] = process.argv.slice(2);
if (!project || !stills) throw new Error('Pass the VANTA-K75 folder and the folder with the rendered pictures.');
const out = path.resolve('public/projects/vanta');
await mkdir(out, { recursive: true });
const file = 'src/content/media/vanta.json';
const manifest = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
const there = (f) => access(f).then(() => true, () => false);

const live = await openKeyboard();
if (!(await there(`${stills}/tall.png`))) await live.shoot(`${stills}/tall.png`, { t: 6.75, centre: 1, lift: 0.16, az: 30, el: 12, dist: 0.55 }, 1290, 2796);
if (!(await there(`${stills}/browser.png`))) await live.shoot(`${stills}/browser.png`, { t: 6.75 }, 2560, 1440);
await live.close();

const final = (n) => path.join(project, 'renders/final', `${n}.png`);
//            picture                     widths                       part of the picture: x, y, w, h
const pictures = {
  hero: [`${stills}/hero.png`, [640, 960, 1440, 1920, 2880]],
  'hero-tall': [`${stills}/tall.png`, [480, 780, 1290]],
  switch: [`${stills}/switch.png`, [640, 1200, 1800, 2560]],
  inside: [`${stills}/inside.png`, [640, 1200, 1800, 2880]],
  chalk: [`${stills}/chalk.png`, [640, 1200, 1800, 2560]],
  cobalt: [`${stills}/cobalt.png`, [640, 1200, 1800, 2560]],
  night: [`${stills}/night.png`, [640, 1200, 1800, 2560]],
  overhead: [final('01_Overhead'), [640, 1200, 1800, 2560]],
  side: [final('03_Side_Profile'), [640, 1200, 1800, 2560]],
  underside: [final('05_Underside'), [640, 1200, 1800, 2560]],
  macro: [final('04_Macro_Escape'), [640, 1200, 1728], [400, 0, 1728, 2160]],
  blender: [final('02_Hero'), [640, 1200, 1800, 2560]],
  browser: [`${stills}/browser.png`, [640, 1200, 1800, 2560]],
};
sharp.concurrency(2);
for (const [name, [src, widths, part]] of Object.entries(pictures)) {
  if (only.length && !only.includes(name)) continue;
  if (!(await there(src))) {
    console.log('missing', src);
    continue;
  }
  let img = sharp(src).removeAlpha();
  if (part) img = img.extract({ left: part[0], top: part[1], width: part[2], height: part[3] });
  img = sharp(await img.png({ compressionLevel: 1 }).toBuffer());
  const { width, height } = await img.metadata();
  const w = widths.filter((x) => x <= width);
  await Promise.all(
    w.flatMap((x) => [
      // dark gradients show bands long before anything else suffers, so these get more than usual
      img.clone().resize({ width: x }).avif({ quality: 66, effort: 4, bitdepth: 10, chromaSubsampling: '4:4:4' }).toFile(path.join(out, `${name}-${x}.avif`)),
      img.clone().resize({ width: x }).webp({ quality: 86, smartSubsample: true }).toFile(path.join(out, `${name}-${x}.webp`)),
    ]),
  );
  const { dominant } = await img.clone().resize(64).stats();
  const last = w.at(-1);
  manifest[name] = { w: last, h: Math.round((height * last) / width), widths: w, color: `#${[dominant.r, dominant.g, dominant.b].map((v) => v.toString(16).padStart(2, '0')).join('')}` };
  console.log(name, last, manifest[name].h, w.join(' '));
}

// The wall behind the board: opaque everywhere but where the board is. A mask for the name on it.
const { data, info } = await sharp(`${stills}/matte.png`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < data.length; i += 4) {
  data[i] = data[i + 1] = data[i + 2] = 0;
  data[i + 3] = 255 - data[i + 3];
}
await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } }).webp({ quality: 1, alphaQuality: 82, effort: 6 }).toFile(path.join(out, 'hero-matte.webp'));
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

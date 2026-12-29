/**
 * AUREL's pictures for the site, from its finished photographs in ../aurel/renders.
 *
 *   node creative/scripts/aurel-assets.mjs [name ...]
 *
 * Writes public/projects/aurel and src/content/media/aurel.json.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const project = '../aurel/renders';
const out = 'public/projects/aurel';
const file = 'src/content/media/aurel.json';
const only = process.argv.slice(2);
await mkdir(out, { recursive: true });
const manifest = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));

const WIDE = [640, 1200, 1800, 2560];
//            picture                               widths                       part of the picture: x, y, w, h
const pictures = {
  hero: ['final/01_Hero', [640, 960, 1440, 1920, 2880, 3840]],
  // the headphones in the middle, for phones
  'hero-tall': ['final/01_Hero', [480, 800, 1200, 1728], [1676, 0, 1728, 2160]],
  // the same with so much ground around them that no frame, from square to very wide, cuts them off. The empty ground
  // goes on for 401 pixels beyond the right edge of the photograph, in the colours that it has at this edge
  whole: ['final/01_Hero', [480, 800, 1200, 1800, 2600, 3456], [785, 0, 3456, 2160]],
  front: ['final/02_FrontSilhouette', WIDE],
  side: ['final/03_SideProfile', [480, 900, 1400, 2000]],
  leather: ['final/04_LeatherMacro', WIDE],
  controls: ['final/05_MechanicalMacro', WIDE],
  flat: ['final/06_TravelPosition', WIDE],
  inside: ['final/07_ExplodedAssembly', [640, 1200, 1800, 2880]],
  positions: ['technical/T02_Mechanical_Configurations', WIDE],
};
sharp.concurrency(2);
for (const [name, [src, widths, part]] of Object.entries(pictures)) {
  if (only.length && !only.includes(name)) continue;
  let img = sharp(path.join(project, `${src}.png`)).removeAlpha();
  const beyond = part ? part[0] + part[2] - (await img.metadata()).width : 0;
  if (beyond > 0) img = sharp(await img.extend({ right: beyond, extendWith: 'copy' }).png({ compressionLevel: 1 }).toBuffer());
  if (part) img = img.extract({ left: part[0], top: part[1], width: part[2], height: part[3] });
  img = sharp(await img.png({ compressionLevel: 1 }).toBuffer());
  const { width, height } = await img.metadata();
  const w = widths.filter((x) => x <= width);
  await Promise.all(
    w.flatMap((x) => [
      // plain paper shows bands long before anything else suffers, so these get more than usual
      img.clone().resize({ width: x }).avif({ quality: 66, effort: 4, bitdepth: 10, chromaSubsampling: '4:4:4' }).toFile(path.join(out, `${name}-${x}.avif`)),
      img.clone().resize({ width: x }).webp({ quality: 86, smartSubsample: true }).toFile(path.join(out, `${name}-${x}.webp`)),
    ]),
  );
  // what is seen until the picture is there: its average
  const { channels } = await sharp(await img.clone().resize(64).png().toBuffer()).stats();
  const last = w.at(-1);
  manifest[name] = { w: last, h: Math.round((height * last) / width), widths: w, color: `#${channels.slice(0, 3).map((c) => Math.round(c.mean).toString(16).padStart(2, '0')).join('')}` };
  console.log(name, last, manifest[name].h, w.join(' '));
}
// only what the list above still knows
for (const name of Object.keys(manifest)) if (!(name in pictures)) delete manifest[name];
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

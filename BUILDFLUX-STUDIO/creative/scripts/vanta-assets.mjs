/**
 * Pictures of VANTA K75 HE for the site.
 *
 *   node creative/scripts/vanta-assets.mjs <VANTA-K75 folder> <folder with the pictures of creative/scenes/vanta.py> [name ...]
 *
 * The final pictures are the project's own. Further moments are rendered from its approved scenes in
 * Blender. Where the live keyboard takes the place of a picture, the picture is drawn by the live
 * keyboard too, with the numbers in src/graphics/k75/views.ts, so nothing jumps.
 */
import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { openKeyboard } from './vanta-live.mjs';

const [project, stills, ...only] = process.argv.slice(2);
if (!project || !stills) throw new Error('Pass the VANTA-K75 folder and the folder with the rendered pictures.');
const out = path.resolve('public/projects/vanta');
await mkdir(out, { recursive: true });
const file = 'src/content/media/vanta.json';
const manifest = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
const there = (f) => access(f).then(() => true, () => false);
const wanted = (name) => !only.length || only.includes(name);

// the site's own numbers
const { outputFiles } = await esbuild.build({ stdin: { contents: "export * from './src/graphics/k75/views'; export { moments } from './src/content/vanta';", resolveDir: process.cwd(), loader: 'ts' }, bundle: true, write: false, format: 'esm', platform: 'node', alias: { '@': path.resolve('src') } });
const { HERO_TALL, figureView, moments } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);
const wide = (name, t) => [figureView(name, false, t), 1920, 1080];
const tall = (name, t) => [figureView(name, true, t), 1120, 1400];

const live = {
  'home-tall': [HERO_TALL, 2400, 2790],
  // the light's animation waits for a click, so its picture is the end
  'from-light': wide('light', moments.light.to),
  'from-light-tall': tall('light', moments.light.to),
  'from-switch': wide('switch', moments.switch.from),
  'from-switch-tall': tall('switch', moments.switch.from),
  'from-inside': wide('inside', moments.inside.from),
  'from-inside-tall': tall('inside', moments.inside.from),
  'from-colours': wide('colours', moments.colours.from),
  'from-colours-tall': tall('colours', moments.colours.from),
  obsidian: wide('colours', moments.colours.from),
  chalk: [...wide('colours', moments.colours.from), { edition: 1 }],
  cobalt: [...wide('colours', moments.colours.from), { edition: 2 }],
  browser: [{ t: 6.75 }, 2560, 1440],
  // what phones see where there is no live 3D: the wide pictures would lose both sides there. The key is down and the sensor glows
  'inside-tall': tall('inside', moments.inside.to),
  'obsidian-tall': tall('colours', moments.colours.from),
  'chalk-tall': [...tall('colours', moments.colours.from), { edition: 1 }],
  'cobalt-tall': [...tall('colours', moments.colours.from), { edition: 2 }],
  'switch-tall': [figureView('switch', true, 12.6), 1120, 1400],
  // with so much ground around it that no frame of the first screen, from upright to very wide, cuts it off
  open: [{ ...figureView('inside', false, moments.inside.to), dist: 0.885 }, 2400, 2000],
  // the same for low windows, where the places are wide
  'open-wide': [{ ...figureView('inside', false, moments.inside.to), dist: 1.02 }, 1920, 1200],
};
const drawn = Object.entries(live).filter(([name]) => wanted(name));
if (drawn.length) {
  const k75 = await openKeyboard();
  for (const [name, args] of drawn) await k75.shoot(`${stills}/live-${name}.png`, ...args);
  await k75.close();
}

const final = (n) => path.join(project, 'renders/final', `${n}.png`);
const fromLive = (name, widths) => [`${stills}/live-${name}.png`, widths];
//            picture                     widths                       part of the picture: x, y, w, h
const pictures = {
  'home-tall': fromLive('home-tall', [600, 1000, 1600, 2400]),
  ...Object.fromEntries(['from-light', 'from-switch', 'from-inside', 'from-colours', 'obsidian', 'chalk', 'cobalt'].map((n) => [n, fromLive(n, [640, 1200, 1920])])),
  ...Object.fromEntries(['from-light-tall', 'from-switch-tall', 'from-inside-tall', 'from-colours-tall', 'inside-tall', 'switch-tall', 'obsidian-tall', 'chalk-tall', 'cobalt-tall'].map((n) => [n, fromLive(n, [480, 1120])])),
  open: fromLive('open', [480, 800, 1200, 1800, 2400]),
  'open-wide': fromLive('open-wide', [480, 800, 1200, 1920]),
  hero: [`${stills}/hero.png`, [640, 960, 1440, 1920, 2880]],
  switch: [`${stills}/switch.png`, [640, 1200, 1800, 2560]],
  inside: [`${stills}/inside.png`, [640, 1200, 1800, 2880]],
  night: [`${stills}/night.png`, [640, 1200, 1800, 2560]],
  overhead: [final('01_Overhead'), [640, 1200, 1800, 2560]],
  side: [final('03_Side_Profile'), [640, 1200, 1800, 2560]],
  underside: [final('05_Underside'), [640, 1200, 1800, 2560]],
  macro: [final('04_Macro_Escape'), [640, 1200, 1728], [400, 0, 1728, 2160]],
  blender: [final('02_Hero'), [640, 1200, 1800, 2560]],
  browser: fromLive('browser', [640, 1200, 1800, 2560]),
  'step-lines': [`${stills}/step-lines.png`, [480, 900, 1600]],
  'step-clay': [`${stills}/clay.png`, [480, 900, 1600]],
  'step-final': [`${stills}/hero.png`, [480, 900, 1600]],
  'step-files': [`${stills}/step-files.png`, [480, 900, 1600]],
};
sharp.concurrency(2);
for (const [name, [src, widths, part]] of Object.entries(pictures)) {
  if (!wanted(name)) continue;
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

// only what the list above still knows
for (const name of Object.keys(manifest)) if (!(name in pictures)) delete manifest[name];
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);

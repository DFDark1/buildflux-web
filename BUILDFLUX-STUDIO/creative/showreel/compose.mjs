/**
 * Cuts the studio reel, once for wide screens and once for phones.
 *
 *   MARGIN=<MARGIN project> AUREL=<AUREL project> node creative/showreel/compose.mjs <render folder> [--draw [shot ...]] [--cut]
 *
 * --draw  renders the drawn shots and VANTA's, and takes the interface moments from MARGIN's own walkthrough.
 *         With names, those shots are rendered again.
 * --cut   joins all shots and encodes the films for the site
 * Needs Playwright with Chromium, ffmpeg, and the frames of creative/showreel/render.sh.
 */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { access, mkdir, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import esbuild from 'esbuild';
import sharp from 'sharp';
import { openKeyboard } from '../scripts/vanta-live.mjs';
import { vantaShots } from './vanta-shots.mjs';

const run = promisify(execFile);
const [dir, ...args] = process.argv.slice(2);
const work = path.resolve(dir);
const again = args.filter((a) => !a.startsWith('--'));
const FPS = 24;

/**
 * The edit. from: folder of numbered frames. drawn: rendered by stage.ts. k75: by VANTA's live keyboard.
 * at: second in MARGIN's walkthrough. use: only these frames, first and last.
 * of/centre: the part of a landscape shot around this x, for the portrait film.
 * photo: one of AUREL's photographs, over which stage.ts moves.
 *
 * The cuts: a line opens into black, and in the black three bars light up. The keys turn cobalt until
 * they fill the picture, and it is MARGIN's wall. Concentric rings become the lid of a jar, and the
 * lid becomes the volume wheel of AUREL. The
 * dividing line of the comparison becomes the first letter of the name, which closes into a line.
 */
const WIDE = [
  { from: 'line', frames: 16, drawn: 'line' },
  { from: 'k75-light', k75: true },
  { from: 'k75-switch', k75: true },
  { from: 'k75-open', k75: true },
  { from: 'k75-wave', k75: true },
  { from: 'macro', frames: 60, use: [12, 45] },
  { from: 'rings', frames: 42, drawn: 'rings', use: [16, 41] },
  { from: 'mono', frames: 54, use: [0, 31] },
  { from: 'aurel-wheel', frames: 28, drawn: 'aurel-wheel', photo: '05_MechanicalMacro' },
  { from: 'aurel-leather', frames: 28, drawn: 'aurel-leather', photo: '04_LeatherMacro' },
  { from: 'aurel-apart', frames: 32, drawn: 'aurel-apart', photo: '07_ExplodedAssembly' },
  { from: 'aurel-whole', frames: 36, drawn: 'aurel-whole', photo: '01_Hero' },
  { from: 'offset', frames: 40, use: [6, 29] },
  { from: 'ui-headline', at: 0.05, frames: 34, use: [4, 33] },
  { from: 'ui-pin', at: 16.85, frames: 36, use: [0, 29] },
  { from: 'ui-model', at: 75.1, frames: 34, use: [0, 22] },
  { from: 'ui-line', at: 34.95, frames: 42, use: [6, 41] },
  { from: 'name', frames: 100, drawn: 'name' },
];
const TALL = [
  { from: 'tall-line', frames: 16, drawn: 'line' },
  { from: 'tall-k75-light', k75: true },
  { from: 'tall-k75-switch', k75: true },
  { from: 'tall-k75-open', k75: true },
  { from: 'tall-k75-wave', k75: true },
  { from: 'tall-macro', frames: 60, of: 'macro', centre: 610, use: [12, 45] },
  { from: 'tall-rings', frames: 42, drawn: 'rings', use: [16, 41] },
  { from: 'tall-mono', frames: 54, of: 'mono', centre: 800, use: [0, 31] },
  { from: 'tall-aurel-wheel', frames: 28, drawn: 'aurel-wheel', photo: '05_MechanicalMacro' },
  { from: 'tall-aurel-leather', frames: 28, drawn: 'aurel-leather', photo: '04_LeatherMacro' },
  { from: 'tall-aurel-apart', frames: 36, drawn: 'aurel-apart', photo: '07_ExplodedAssembly' },
  { from: 'tall-aurel-whole', frames: 34, drawn: 'aurel-whole', photo: '01_Hero' },
  { from: 'tall-offset', frames: 40, of: 'offset', centre: 715, use: [6, 29] },
  { from: 'tall-compare', frames: 72, drawn: 'compare', use: [8, 71] },
  { from: 'tall-name', frames: 100, drawn: 'name' },
];
for (const e of [...WIDE, ...TALL]) if (e.k75) e.frames = vantaShots[e.from.replace('tall-', '')].frames;
const pad = (n) => String(n).padStart(3, '0');
const exists = (file) => access(file).then(() => true, () => false);
const count = async (folder) => (await readdir(path.join(work, folder)).catch(() => [])).filter((f) => f.endsWith('.png')).length;

if (args.includes('--draw')) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { outputFiles } = await esbuild.build({ entryPoints: ['creative/showreel/stage.ts'], bundle: true, write: false, format: 'iife', alias: { '@': path.resolve('src') } });
  const versions = await Promise.all(
    ['form03-portrait-v1', 'form03-portrait-v2'].map(async (n) => {
      const jpg = await sharp(path.join(process.env.MARGIN, 'creative/renders', `${n}.jpg`)).resize({ width: 1480 }).jpeg({ quality: 94 }).toBuffer();
      return `data:image/jpeg;base64,${jpg.toString('base64')}`;
    }),
  );
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // two pages share the work
  const jobs = [[WIDE, 1600, 900], [TALL, 900, 1600]].flatMap(([edit, w, h]) => edit.filter((e) => e.drawn).map((e) => ({ ...e, w, h })));
  await Promise.all([0, 1].map(async () => {
    for (let s = jobs.shift(); s; s = jobs.shift()) {
      const page = await browser.newPage({ viewport: { width: s.w, height: s.h } });
      await page.setContent(`<style>body{margin:0;overflow:hidden}canvas,#metal{position:absolute;inset:0;width:${s.w}px;height:${s.h}px;display:block}</style>`);
      await page.addScriptTag({ content: outputFiles[0].text });
      if (s.drawn === 'compare') await page.evaluate((v) => window.load(v), versions);
      if (s.photo) {
        const jpg = await sharp(path.join(process.env.AUREL ?? '../aurel', 'renders/final', `${s.photo}.png`)).removeAlpha().jpeg({ quality: 95, chromaSubsampling: '4:4:4' }).toBuffer();
        await page.evaluate(([name, src]) => window.loadPhoto(name, src), [s.drawn, `data:image/jpeg;base64,${jpg.toString('base64')}`]);
      }
      await mkdir(path.join(work, s.from), { recursive: true });
      for (let f = 0; f < s.frames; f++) {
        const file = path.join(work, s.from, `${pad(f)}.png`);
        if (!again.includes(s.from) && (await exists(file))) continue;
        await page.evaluate(([a, b, c]) => window.draw(a, b, c), [s.drawn, f, s.frames]);
        await page.screenshot({ path: file });
      }
      await page.close();
      console.log('drawn', s.from);
    }
  }));
  await browser.close();
  const turns = [[WIDE, 1600, 900], [TALL, 900, 1600]].flatMap(([edit, w, h]) => edit.filter((e) => e.k75).map((e) => ({ ...e, w, h })));
  await Promise.all([0, 1].map(async () => {
    const k75 = await openKeyboard();
    for (let s = turns.shift(); s; s = turns.shift()) {
      const shot = vantaShots[s.from.replace('tall-', '')];
      await mkdir(path.join(work, s.from), { recursive: true });
      for (let f = 0; f < s.frames; f++) {
        const file = path.join(work, s.from, `${pad(f)}.png`);
        if (again.includes(s.from) || !(await exists(file))) await k75.shoot(file, shot.view(f, s.h > s.w), s.w, s.h);
      }
      console.log('drawn', s.from);
    }
    await k75.close();
  }));
  const film = path.join(process.env.MARGIN, 'release/margin-walkthrough.mp4');
  await Promise.all(
    WIDE.filter((e) => e.at !== undefined).map(async (e) => {
      if (!again.includes(e.from) && (await count(e.from)) === e.frames) return;
      const out = path.join(work, e.from);
      await rm(out, { recursive: true, force: true });
      await mkdir(out, { recursive: true });
      await run('ffmpeg', ['-v', 'error', '-ss', String(e.at), '-i', film, '-vf', `fps=${FPS},scale=1600:900:flags=lanczos`, '-frames:v', String(e.frames), '-start_number', '0', path.join(out, '%03d.png')]);
    }),
  );
}

if (args.includes('--cut')) {
  await mkdir('public/video', { recursive: true });
  await Promise.all(
    TALL.filter((e) => e.of).map(async (e) => {
      if ((await count(e.of)) < e.frames) return;
      const out = path.join(work, e.from);
      await rm(out, { recursive: true, force: true });
      await mkdir(out, { recursive: true });
      await run('ffmpeg', ['-v', 'error', '-start_number', '0', '-i', path.join(work, e.of, '%03d.png'), '-vf', `crop=506:900:${e.centre - 253}:0,scale=900:1600:flags=lanczos`, '-start_number', '0', path.join(out, '%03d.png')]);
    }),
  );
  const join = async (edit, name) => {
    const all = path.join(work, name);
    await rm(all, { recursive: true, force: true });
    await mkdir(all, { recursive: true });
    let n = 0;
    for (const e of edit) {
      const have = await count(e.from);
      if (have < e.frames) {
        console.log(`${name}: ${e.from} has ${have} of ${e.frames} frames and is left out`);
        continue;
      }
      const [first, last] = e.use ?? [0, e.frames - 1];
      for (let f = first; f <= last; f++) await symlink(path.join(work, e.from, `${pad(f)}.png`), path.join(all, `${String(n++).padStart(4, '0')}.png`));
    }
    console.log(`${name}: ${n} frames, ${(n / FPS).toFixed(1)} s`);
    return path.join(all, '%04d.png');
  };
  // HD colour, converted and labelled as such. Left to itself ffmpeg uses the old matrix, and the cobalt turns greenish
  const colour = (size) => `scale=${size}:flags=lanczos:in_range=pc:out_range=tv:out_color_matrix=bt709,format=yuv420p`;
  const labels = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
  const encode = (input, size, crf, out) =>
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-i', input, '-vf', colour(size), ...labels, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-movflags', '+faststart', '-an', out], { maxBuffer: 1 << 24 });
  // the page shows the same film from another beginning on, so that its first picture is not black
  const from = (edit, shot) => [...edit.slice(edit.findIndex((e) => e.from === shot)), ...edit.slice(0, edit.findIndex((e) => e.from === shot))];
  const [wide, tall] = [await join(WIDE, 'cut-wide'), await join(TALL, 'cut-tall')];
  const loops = [await join(from(WIDE, 'aurel-wheel'), 'loop-wide'), await join(from(TALL, 'tall-aurel-wheel'), 'loop-tall')];
  await Promise.all([
    encode(wide, '1600:900', 21, 'public/video/reel.mp4'),
    encode(tall, '900:1600', 22, 'public/video/reel-tall.mp4'),
    encode(loops[0], '1280:720', 27, 'public/video/reel-loop.mp4'),
    encode(loops[1], '720:1280', 27, 'public/video/reel-loop-tall.mp4'),
    // the services section shows one shot of it, once
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', '24', '-i', path.join(work, 'k75-open', '%03d.png'), '-vf', colour('960:540'), ...labels, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-movflags', '+faststart', '-an', 'public/video/service-animation.mp4']),
  ]);
  // what can be seen, for people who cannot see it. Each text lasts for a number of shots
  const told = (margin) => [
    [2, 'A black line opens until everything is black. Three orange bars light up in it, then the letters of a keyboard, key after key, and then the whole keyboard: VANTA K75 HE.'],
    [1, 'One key, cut open. It goes down, and a sensor below its magnet lights up.'],
    [1, 'The keyboard comes apart into its layers.'],
    [1, 'Its keys turn from white to cobalt blue, until blue fills the picture.'],
    [1, 'Close along steel and brass tubes in front of a cobalt wall.'],
    [2, 'Concentric rings become the lid of a jar in a white packaging range.'],
    [4, 'AUREL H1, headphones in champagne metal and ivory leather: the volume wheel, a cushion with its seam, an ear cup taken apart, and the whole pair.'],
    [1, 'Magazines with red and blue shapes.'],
    margin,
    [1, 'The dividing line becomes the first letter of the name BUILDFLUX. It closes again into one line.'],
  ];
  const clock = (f) => `00:${(f / FPS).toFixed(3).padStart(6, '0')}`;
  const length = (e) => (e.use ? e.use[1] - e.use[0] + 1 : e.frames);
  const tell = (edit, texts, file) => {
    let [shot, at, vtt] = [0, 0, 'WEBVTT\n'];
    for (const [shots, text] of texts) {
      const end = at + edit.slice(shot, shot + shots).reduce((n, e) => n + length(e), 0);
      vtt += `\n${clock(at)} --> ${clock(end)}\n${text}\n`;
      [shot, at] = [shot + shots, end];
    }
    return writeFile(file, vtt);
  };
  await tell(WIDE, told([4, 'The MARGIN interface: a headline, a comment being pinned, the sculpture turned in 3D, two versions compared.']), 'public/video/reel.vtt');
  await tell(TALL, told([1, 'MARGIN compares two versions of a poster. The line between them moves across the steel sculpture.']), 'public/video/reel-tall.vtt');
  // where the films on the page begin, for `begins` in src/content/reel.ts
  for (const edit of [WIDE, TALL]) {
    const before = edit.slice(0, edit.findIndex((e) => e.from.endsWith('aurel-wheel')));
    console.log(`AUREL after ${before.reduce((n, e) => n + length(e), 0)} frames`);
  }
}

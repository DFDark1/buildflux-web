/**
 * Cuts the studio reel.
 *
 *   MARGIN=<MARGIN project> node creative/showreel/compose.mjs <render folder> [--draw] [--cut]
 *
 * --draw  renders the drawn shots and takes the interface moments from MARGIN's own walkthrough
 * --cut   joins all shots and encodes the films for the site
 * Needs Playwright with Chromium, ffmpeg, and the frames of creative/showreel/render.sh.
 */
import { createRequire } from 'node:module';
import { execFile } from 'node:child_process';
import { access, mkdir, readdir, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import esbuild from 'esbuild';

const run = promisify(execFile);
const [dir, ...flags] = process.argv.slice(2);
const work = path.resolve(dir);
const FPS = 24;

/** the edit, in order. from: folder of numbered frames */
const EDIT = [
  { from: 'letter', frames: 62, drawn: true },
  { from: 'macro', frames: 60 },
  { from: 'versions', frames: 48 },
  { from: 'rings', frames: 42, drawn: true },
  { from: 'mono', frames: 54 },
  { from: 'offset', frames: 40 },
  { from: 'ui-headline', at: 0.05, frames: 34 },
  { from: 'ui-pin', at: 16.85, frames: 36 },
  { from: 'ui-model', at: 75.1, frames: 34 },
  { from: 'ui-line', at: 34.95, frames: 42 },
  { from: 'name', frames: 100, drawn: true },
];
const pad = (n) => String(n).padStart(3, '0');

if (flags.includes('--draw')) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { outputFiles } = await esbuild.build({ entryPoints: ['creative/showreel/stage.ts'], bundle: true, write: false, format: 'iife' });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  // two pages share the work; each draws every second frame
  await Promise.all([0, 1].map(async (half) => {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.setContent('<style>body{margin:0;overflow:hidden}canvas,#metal{position:absolute;inset:0;width:1600px;height:900px;display:block}</style>');
    await page.addScriptTag({ content: outputFiles[0].text });
    for (const s of EDIT.filter((e) => e.drawn)) {
      await mkdir(path.join(work, s.from), { recursive: true });
      for (let f = half; f < s.frames; f += 2) {
        const file = path.join(work, s.from, `${pad(f)}.png`);
        if (!flags.includes('--again') && (await access(file).then(() => true, () => false))) continue;
        await page.evaluate(([a, b, c]) => window.draw(a, b, c), [s.from, f, s.frames]);
        await page.screenshot({ path: file });
      }
    }
  }));
  await browser.close();
  const film = path.join(process.env.MARGIN, 'release/margin-walkthrough.mp4');
  await Promise.all(
    EDIT.filter((e) => e.at !== undefined).map(async (e) => {
      const out = path.join(work, e.from);
      await rm(out, { recursive: true, force: true });
      await mkdir(out, { recursive: true });
      await run('ffmpeg', ['-v', 'error', '-ss', String(e.at), '-i', film, '-vf', `fps=${FPS},scale=1600:900:flags=lanczos`, '-frames:v', String(e.frames), '-start_number', '0', path.join(out, '%03d.png')]);
    }),
  );
  console.log('drawn');
}

if (flags.includes('--cut')) {
  const reel = path.join(work, 'reel');
  await rm(reel, { recursive: true, force: true });
  await mkdir(reel, { recursive: true });
  let n = 0;
  for (const e of EDIT) {
    const have = (await readdir(path.join(work, e.from)).catch(() => [])).filter((f) => f.endsWith('.png')).length;
    if (have < e.frames) {
      console.log(`${e.from}: ${have} of ${e.frames} frames, skipped`);
      continue;
    }
    for (let f = 0; f < e.frames; f++) await symlink(path.join(work, e.from, `${pad(f)}.png`), path.join(reel, `${String(n++).padStart(4, '0')}.png`));
  }
  await mkdir('public/video', { recursive: true });
  const encode = (input, start, size, crf, out, extra = []) =>
    run('ffmpeg', ['-v', 'error', '-y', '-framerate', String(FPS), '-start_number', String(start), '-i', input, ...extra, '-vf', `scale=${size}:flags=lanczos,format=yuv420p`, '-c:v', 'libx264', '-preset', 'slow', '-crf', String(crf), '-movflags', '+faststart', '-an', out], { maxBuffer: 1 << 24 });
  await Promise.all([
    encode(path.join(reel, '%04d.png'), 0, '1600:900', 21, 'public/video/reel.mp4'),
    encode(path.join(reel, '%04d.png'), 0, '1280:720', 27, 'public/video/reel-loop.mp4'),
  ]);
  // the services section shows one shot of it
  const macro = path.join(work, 'macro');
  if ((await readdir(macro).catch(() => [])).length >= 60)
    await run('ffmpeg', ['-v', 'error', '-y', '-framerate', '24', '-i', path.join(macro, '%03d.png'), '-filter_complex', '[0]split[a][b];[b]reverse[r];[a][r]concat=n=2,scale=960:540:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-movflags', '+faststart', '-an', 'public/video/service-animation.mp4']);
  await writeFile('public/video/reel.vtt', `WEBVTT

00:00.000 --> 00:02.500
A black line. A second line beside it turns and opens into the curve of a B, made of steel and brass tubes.

00:02.500 --> 00:07.000
Close along the tubes on cobalt blue, then the whole sculpture as its light and metal change.

00:07.000 --> 00:12.700
Concentric rings. One becomes the lid of a jar in a white packaging range, then magazines with red and blue shapes.

00:12.700 --> 00:18.800
The MARGIN interface: a headline, a comment being pinned, the sculpture turned in 3D, two versions compared.

00:18.800 --> 00:22.900
The dividing line becomes the first letter of the name BUILDFLUX. It closes again into one line.
`);
  console.log(`cut: ${n} frames, ${(n / FPS).toFixed(1)} s`);
}

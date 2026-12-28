/**
 * MARGIN's application in use, for the home page: fifteen seconds of the project's own walkthrough,
 * cut to the program's window, and its first picture. On phones only the part with the work in it is
 * shown, because the whole window would be too small to read.
 *
 *   node creative/scripts/margin-app.mjs <MARGIN project>
 */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const film = path.join(process.argv[2] ?? '', 'release/margin-walkthrough.mp4');
const [FROM, LENGTH] = [65.9, 15.2];
const colour = ['-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv'];
//      name             width height left top  film    pictures
const cuts = [
  ['app-board', '', 1712, 944, 160, 94, 1440, [640, 1200, 1712]],
  ['app-board-tall', '-tall', 944, 944, 412, 94, 900, [480, 944]],
];
const file = 'src/content/media/margin.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
await Promise.all(
  cuts.map(async ([name, end, w, h, x, y, size, widths]) => {
    const crop = `crop=${w}:${h}:${x}:${y}`;
    await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(FROM), '-t', String(LENGTH), '-i', film, '-vf', `${crop},setpts=PTS/1.15,fps=30,scale=${size}:-2:flags=lanczos,format=yuv420p`, ...colour, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-movflags', '+faststart', '-an', `public/video/margin-app${end}.mp4`]);
    const { stdout } = await run('ffmpeg', ['-v', 'error', '-ss', String(FROM), '-i', film, '-vf', crop, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 });
    for (const width of widths) {
      const img = sharp(stdout).removeAlpha().resize({ width });
      await img.clone().avif({ quality: 60, effort: 4 }).toFile(`public/projects/margin/${name}-${width}.avif`);
      await img.clone().webp({ quality: 82 }).toFile(`public/projects/margin/${name}-${width}.webp`);
    }
    manifest[name] = { w, h, widths, color: '#fdfefb' };
  }),
);
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log(cuts.map(([name]) => name).join(', '));

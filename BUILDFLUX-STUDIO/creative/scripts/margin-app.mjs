/**
 * MARGIN's application in use, for the home page: fifteen seconds of the project's own walkthrough,
 * cut to the program's window, and its first picture. On phones only the part with the work in it is
 * shown, because the whole window would be too small to read.
 *
 *   node creative/scripts/margin-app.mjs <frames of the walkthrough, part 5> [first frame]
 *
 * MARGIN's own film shows the 08 as it was before its correction (see documentation/architecture.md).
 * So part 5 is recorded again on the corrected demo, with the project's own recorder:
 *   BASE=http://localhost:3000/live/margin/index.html node <MARGIN>/tools/walkthrough.cjs 5 <folder>
 */
import { execFile } from 'node:child_process';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import sharp from 'sharp';

const run = promisify(execFile);
const [frames, first = '88'] = process.argv.slice(2);
if (!frames) throw new Error('Pass the folder with the recorded frames.');
const LENGTH = 15.2;
/** full-range JPEG pictures, sixty a second */
const film = ['-framerate', '60', '-start_number', first, '-t', String(LENGTH), '-i', path.join(frames, '%05d.jpg')];
const hd = 'in_color_matrix=bt601:out_color_matrix=bt709:in_range=full:out_range=tv';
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
    await run('ffmpeg', ['-v', 'error', '-y', ...film, '-vf', `${crop},setpts=PTS/1.15,fps=30,scale=${size}:-2:flags=lanczos:${hd},format=yuv420p`, ...colour, '-c:v', 'libx264', '-preset', 'slow', '-crf', '25', '-movflags', '+faststart', '-an', `public/video/margin-app${end}.mp4`]);
    const { stdout } = await run('ffmpeg', ['-v', 'error', ...film, '-vf', crop, '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], { encoding: 'buffer', maxBuffer: 1 << 26 });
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

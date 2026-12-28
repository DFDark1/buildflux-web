/**
 * Two of the four pictures for "How we work", from the passes of creative/scenes/vanta.py.
 *
 *   node creative/scripts/vanta-steps.mjs <folder with the pictures>
 *
 * lines: a line wherever one part ends and the next begins, and wherever a surface turns sharply.
 * files: the finished pictures side by side, in the formats a customer gets.
 */
import path from 'node:path';
import sharp from 'sharp';

const dir = process.argv[2];
const at = (n) => path.join(dir, n);
const PAPER = [230, 227, 220];
const INK = [12, 12, 13];

const read = async (n) => sharp(at(n)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const [shape, parts] = await Promise.all([read('shape.png'), read('parts.png')]);
const { width: W, height: H } = shape.info;
const step = (d, i, j) => Math.max(Math.abs(d[i] - d[j]), Math.abs(d[i + 1] - d[j + 1]), Math.abs(d[i + 2] - d[j + 2]));
const paper = Buffer.alloc(W * H, 255);
// a round pen, seven pixels wide here and three and a half in the picture
const PEN = [];
for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) if (x * x + y * y <= 11) PEN.push(y * W + x);
// rounded edges turn over a few pixels, so surfaces are compared at some distance
const FAR = 4;
for (let y = 8; y < H - 8; y++)
  for (let x = 8; x < W - 8; x++) {
    const o = y * W + x;
    const i = o * 4;
    const line = [1, W].some((d) => {
      const j = i + d * 4;
      const [a, b] = [i - FAR * d * 2, i + FAR * d * 2];
      if (Math.abs(shape.data[i + 3] - shape.data[j + 3]) > 90) return true;
      if (shape.data[a + 3] < 200 || shape.data[b + 3] < 200) return false;
      return step(parts.data, i, j) > 26 || step(shape.data, a, b) > 60;
    });
    if (line) for (const p of PEN) paper[o + p] = 0;
  }
const drawing = Buffer.alloc(W * H * 3);
for (let o = 0; o < W * H; o++) for (let c = 0; c < 3; c++) drawing[o * 3 + c] = paper[o] ? PAPER[c] : INK[c];
await sharp(drawing, { raw: { width: W, height: H, channels: 3 } }).resize(W / 2).png().toFile(at('step-lines.png'));

const cut = (n, width, height, position = 'centre') => sharp(at(n)).removeAlpha().resize(width, height, { fit: 'cover', position }).png().toBuffer();
const [a, b, c, d] = await Promise.all([cut('hero.png', 1010, 568), cut('live-chalk.png', 430, 430), cut('inside.png', 540, 430, 'right'), cut('live-home-tall.png', 440, 1038)]);
await sharp({ create: { width: 1600, height: 1200, channels: 3, background: { r: PAPER[0], g: PAPER[1], b: PAPER[2] } } })
  .composite([
    { input: a, left: 55, top: 81 },
    { input: b, left: 55, top: 689 },
    { input: c, left: 525, top: 689 },
    { input: d, left: 1105, top: 81 },
  ])
  .png()
  .toFile(at('step-files.png'));
console.log('step-lines, step-files');

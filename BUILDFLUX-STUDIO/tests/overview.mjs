/** Puts the captures of one folder on a sheet, in the order of their list. Run after tests/captures.mjs. */
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const OUT = 'documentation/captures';
const list = [...(await readFile(path.join(OUT, 'README.md'), 'utf8')).matchAll(/\]\(((desktop|phone)\/[^)]+)\)/g)].map((m) => m[1]);
for (const [folder, columns, width] of [['desktop', 5, 640], ['phone', 11, 290]]) {
  const files = list.filter((f) => f.startsWith(`${folder}/`));
  const tiles = await Promise.all(files.map((f) => sharp(path.join(OUT, f)).resize({ width }).toBuffer({ resolveWithObject: true })));
  const height = tiles[0].info.height;
  const gap = 24;
  const rows = Math.ceil(files.length / columns);
  await sharp({ create: { width: columns * (width + gap) + gap, height: rows * (height + gap) + gap, channels: 3, background: '#d9d6cf' } })
    .composite(tiles.map((t, i) => ({ input: t.data, left: gap + (i % columns) * (width + gap), top: gap + Math.floor(i / columns) * (height + gap) })))
    .webp({ quality: 82 })
    .toFile(path.join(OUT, `overview-${folder}.webp`));
}

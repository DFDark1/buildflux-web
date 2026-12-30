/**
 * Logo masters, favicon and app icons, all drawn from src/graphics/letterforms.ts.
 *
 *   node creative/scripts/brand.mjs [folder for the same logo as PNG files]
 */
import { mkdir, writeFile } from 'node:fs/promises';
import esbuild from 'esbuild';
import sharp from 'sharp';

const { outputFiles } = await esbuild.build({ entryPoints: ['src/graphics/letterforms.ts'], bundle: true, write: false, format: 'esm' });
const { logo, symbol } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].text).toString('base64')}`);

const INK = '#0c0c0d';
const BONE = '#f1efea';
const VERMILION = '#ff4d24';
const r = (n) => Math.round(n * 100) / 100;

function wordmark(color, curve = color, options) {
  const l = logo(options);
  const body = l.letters.map((a) => `<path transform="translate(${r(a.x)} 0)" fill="${a.curve ? curve : color}" d="${a.d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(l.w)} 100" role="img" aria-label="BuildFlux">${body}</svg>\n`;
}
/** pad: free space around, in hundredths of the height */
function mark(stem, curve, { pad = 0, ground, style = '', cls = false, options } = {}) {
  const m = symbol(options);
  const side = 100 + pad * 2;
  const x = (side - m.w) / 2 - pad;
  const box = pad ? `${-pad - 0} ${-pad} ${side} ${side}` : `0 0 ${r(m.w)} 100`;
  const at = pad ? x : 0;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" role="img" aria-label="BuildFlux">${style}${ground ? `<rect x="${-pad}" y="${-pad}" width="${side}" height="${side}" fill="${ground}"/>` : ''}<path ${cls ? 'class="s" ' : ''}fill="${stem}" transform="translate(${r(at)} 0)" d="${m.stem}"/><path fill="${curve}" transform="translate(${r(at + m.at)} 0)" d="${m.curve}"/></svg>\n`;
}

/** The logo and the name beside it, as they stand in the bar of the site: 36 and 21 high, 12 apart. */
function lockup(ink) {
  const m = symbol();
  const l = logo({ s: 19, width: 72, gap: 9.5, slit: 6.5 });
  const k = 21 / 36;
  const at = m.w + (12 / 36) * 100;
  const name = l.letters.map((a) => `<path transform="translate(${r(a.x)} 0)" d="${a.d}"/>`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(at + l.w * k)} 100" role="img" aria-label="BuildFlux"><path fill="${ink}" d="${m.stem}"/><path fill="${VERMILION}" transform="translate(${m.at} 0)" d="${m.curve}"/><g fill="${ink}" transform="translate(${r(at)} ${r((100 * (1 - k)) / 2)}) scale(${k.toFixed(4)})">${name}</g></svg>\n`;
}

await mkdir('creative/logo', { recursive: true });
await mkdir('public/branding', { recursive: true });
const small = { s: 19, width: 72, gap: 9.5, slit: 6.5 };
const files = {
  'wordmark-ink.svg': wordmark(INK),
  'wordmark-white.svg': wordmark('#ffffff'),
  'wordmark-accent.svg': wordmark(INK, VERMILION),
  'wordmark-accent-on-dark.svg': wordmark(BONE, VERMILION),
  'wordmark-small.svg': wordmark(INK, INK, small),
  'symbol-ink.svg': mark(INK, INK),
  'symbol-white.svg': mark('#ffffff', '#ffffff'),
  'symbol-accent.svg': mark(INK, VERMILION),
  'symbol-accent-on-dark.svg': mark(BONE, VERMILION),
  'lockup-accent.svg': lockup(INK),
  'lockup-accent-on-dark.svg': lockup(BONE),
};
for (const [name, svg] of Object.entries(files)) await writeFile(`creative/logo/${name}`, svg);
await writeFile('public/branding/wordmark.svg', files['wordmark-ink.svg']);
await writeFile('public/branding/symbol.svg', files['symbol-accent.svg']);

// browser tab: a wider slit so the two parts stay apart at 16 px, and a stem that follows the theme
const tab = { s: 26, width: 58, slit: 11 };
const icon = mark(INK, VERMILION, {
  pad: 4,
  cls: true,
  options: tab,
  style: `<style>@media(prefers-color-scheme:dark){.s{fill:${BONE}}}</style>`,
});
await writeFile('src/app/icon.svg', icon);
const app = mark(BONE, VERMILION, { pad: 34, ground: INK, options: { s: 23, width: 60, slit: 8.5 } });
await sharp(Buffer.from(app), { density: 300 }).resize(180, 180).png().toFile('src/app/apple-icon.png');

// favicon.ico for everything that does not read SVG: one 32 px PNG in an ICO container
const png = await sharp(Buffer.from(mark(INK, VERMILION, { pad: 4, options: tab })), { density: 300 }).resize(32, 32).png().toBuffer();
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(32, 6);
head.writeUInt8(32, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(png.length, 14);
head.writeUInt32LE(22, 18);
await writeFile('src/app/favicon.ico', Buffer.concat([head, png]));
// for other places than this site: transparent, and square ones for profile pictures
const folder = process.argv[2];
if (folder) {
  await mkdir(folder, { recursive: true });
  const save = (svg, name, size) => sharp(Buffer.from(svg), { density: 1200 }).resize(size).png().toFile(`${folder}/${name}.png`);
  await save(files['symbol-accent.svg'], 'logo-for-light-backgrounds', { height: 2000 });
  await save(files['symbol-accent-on-dark.svg'], 'logo-for-dark-backgrounds', { height: 2000 });
  await save(files['lockup-accent.svg'], 'logo-with-name-for-light-backgrounds', { width: 3000 });
  await save(files['lockup-accent-on-dark.svg'], 'logo-with-name-for-dark-backgrounds', { width: 3000 });
  await save(mark(INK, VERMILION, { pad: 45, ground: '#efeee8' }), 'profile-picture-light', { width: 1080 });
  await save(mark(BONE, VERMILION, { pad: 45, ground: INK }), 'profile-picture-dark', { width: 1080 });
}
console.log('logo masters:', Object.keys(files).length, '· icons: icon.svg, apple-icon.png, favicon.ico');

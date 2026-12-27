/**
 * The still that stands in for the live sculpture: before WebGL is ready, without it, and for
 * visitors who prefer less motion. Rendered by the same shader, so the hand-over cannot be seen.
 *
 *   node creative/scripts/letter.mjs        (needs Playwright with Chromium)
 */
import { createRequire } from 'node:module';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import esbuild from 'esbuild';
import sharp from 'sharp';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

/** frame around the sculpture, in its own units: keep in step with .still in Title.module.css */
const FRAME = { left: -1.7, right: 2.7, top: 2.5, bottom: -3.3 };
const UNIT = 300;

const { outputFiles } = await esbuild.build({
  stdin: {
    contents: `
      import { RibbonRenderer } from './src/graphics/ribbon/renderer';
      import { PAPER } from './src/graphics/ribbon/rigs';
      import { LETTER } from './src/sections/home/title/metrics';
      globalThis.buildfluxInsist = true;
      window.draw = (w, h, x, y, size) => {
        const r = new RibbonRenderer(document.body);
        r.resize(w, h, 2);
        r.render({ angle: LETTER, twist: 0, tilt: 0, x, y, size, shadow: 1 }, PAPER);
      };`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'iife',
});

const w = Math.round((FRAME.right - FRAME.left) * UNIT);
const h = Math.round((FRAME.top - FRAME.bottom) * UNIT);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
await page.setContent(`<style>body{margin:0;background:transparent}canvas{display:block;width:${w}px;height:${h}px}</style>`);
await page.addScriptTag({ content: outputFiles[0].text });
await page.evaluate(([w, h, x, y, s]) => window.draw(w, h, x, y, s), [w, h, -FRAME.left * UNIT, FRAME.top * UNIT, UNIT]);
const png = await page.screenshot({ omitBackground: true });
await browser.close();

await mkdir('public/projects/studio', { recursive: true });
const widths = [440, 660, 880, w];
await Promise.all(
  widths.flatMap((v) => [
    sharp(png).resize({ width: v }).avif({ quality: 54, effort: 5 }).toFile(`public/projects/studio/letter-${v}.avif`),
    sharp(png).resize({ width: v }).webp({ quality: 82, alphaQuality: 90 }).toFile(`public/projects/studio/letter-${v}.webp`),
  ]),
);
const file = 'src/content/media/studio.json';
const manifest = JSON.parse(await readFile(file, 'utf8').catch(() => '{}'));
manifest.letter = { w, h, widths, alpha: true };
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log('letter', w, h);

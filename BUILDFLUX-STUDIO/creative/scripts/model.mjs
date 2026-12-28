/**
 * MARGIN's model for visitors without 3D or without motion, taken from the live scene itself.
 *
 *   node creative/scripts/model.mjs        (needs Playwright with Chromium)
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import esbuild from 'esbuild';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
/** frame around the model, in its own units. Keep in step with .modelStill in Margin.module.css */
const MODEL = { left: 1.9, top: 2.5, width: 7, height: 5.7, unit: 240 };

const { outputFiles } = await esbuild.build({
  stdin: {
    contents: `
      import { RibbonRenderer } from './src/graphics/ribbon/renderer';
      import { COBALT } from './src/graphics/ribbon/rigs';
      globalThis.buildfluxInsist = true;
      window.model = async ({ left, top, width, height, unit }) => {
        const r = new RibbonRenderer(document.getElementById('host'));
        await r.ready();
        r.resize(width * unit, height * unit, 1);
        r.canvas.style.cssText = \`width:\${width * unit}px;height:\${height * unit}px\`;
        r.render({ angle: -0.33, twist: 0, tilt: 0, x: left * unit, y: top * unit, size: unit }, COBALT);
      };`,
    resolveDir: process.cwd(),
    loader: 'ts',
  },
  bundle: true,
  write: false,
  format: 'iife',
  alias: { '@': path.resolve('src') },
});
const [w, h] = [MODEL.width * MODEL.unit, MODEL.height * MODEL.unit];
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 2 });
await page.setContent('<style>body{margin:0}canvas{display:block}</style><div id="host"></div>');
await page.addScriptTag({ content: outputFiles[0].text });
await page.evaluate((m) => window.model(m), MODEL);
const png = await sharp(await page.screenshot({ omitBackground: true })).resize({ width: w }).png().toBuffer();
await browser.close();

const widths = [480, 960, w];
await Promise.all(
  widths.flatMap((v) => [
    sharp(png).resize({ width: v }).avif({ quality: 58, effort: 4 }).toFile(`public/projects/studio/model-${v}.avif`),
    sharp(png).resize({ width: v }).webp({ quality: 80, alphaQuality: 90 }).toFile(`public/projects/studio/model-${v}.webp`),
  ]),
);
const file = 'src/content/media/studio.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
manifest.model = { w, h, widths, alpha: true };
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log('model');

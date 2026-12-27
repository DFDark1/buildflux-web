/**
 * Stills for visitors without 3D or without motion, taken from the live scenes themselves:
 * the line, the clay and the metal of "How a project moves", and MARGIN's model.
 *
 *   node creative/scripts/steps.mjs        (needs Playwright with Chromium)
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import esbuild from 'esbuild';
import sharp from 'sharp';

const { chromium } = createRequire(import.meta.url)('playwright');
/** the right part of a 1440 × 900 window. Keep in step with .stills in Process.module.css */
const FRAME = { x: 742, y: 0, width: 698, height: 900 };
/** frame around the model, in its own units. Keep in step with .modelStill in Margin.module.css */
const MODEL = { left: 1.9, top: 2.5, width: 7, height: 5.7, unit: 240 };
const STATES = { 'step-line': 0.8, 'step-clay': 1.55, 'step-metal': 2.42 };

const { outputFiles } = await esbuild.build({
  stdin: {
    contents: `
      import { RibbonRenderer } from './src/graphics/ribbon/renderer';
      import { COBALT } from './src/graphics/ribbon/rigs';
      import { ProcessStage } from './src/sections/home/process/stage';
      globalThis.buildfluxInsist = true;
      window.show = async (p) => {
        window.stage ??= await ProcessStage.create(document.getElementById('host'));
        window.stage.resize({ x: 1440 * 0.71, y: 900 * 0.545, size: 900 * 0.164 });
        window.stage.draw(p);
      };
      window.model = ({ left, top, width, height, unit }) => {
        window.stage.dispose();
        const r = new RibbonRenderer(document.getElementById('host'));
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
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
await page.setContent('<style>body{margin:0}#host,canvas{width:1440px;height:900px;display:block}</style><div id="host"></div>');
await page.addScriptTag({ content: outputFiles[0].text });
const file = 'src/content/media/studio.json';
const manifest = JSON.parse(await readFile(file, 'utf8'));
const save = async (name, png, w, h) => {
  const widths = [480, 960, w];
  await Promise.all(
    widths.flatMap((v) => [
      sharp(png).resize({ width: v }).avif({ quality: 58, effort: 4 }).toFile(`public/projects/studio/${name}-${v}.avif`),
      sharp(png).resize({ width: v }).webp({ quality: 80, alphaQuality: 90 }).toFile(`public/projects/studio/${name}-${v}.webp`),
    ]),
  );
  manifest[name] = { w, h, widths, alpha: true };
};
for (const [name, p] of Object.entries(STATES)) {
  await page.evaluate((v) => window.show(v), p);
  await save(name, await page.screenshot({ omitBackground: true, clip: FRAME }), FRAME.width * 2, FRAME.height * 2);
}
const size = { width: MODEL.width * MODEL.unit, height: MODEL.height * MODEL.unit };
await page.setViewportSize({ width: Math.max(1440, size.width), height: size.height });
await page.evaluate((m) => window.model(m), MODEL);
const model = await sharp(await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, ...size } })).resize({ width: size.width }).png().toBuffer();
await save('model', model, size.width, size.height);
await browser.close();
await writeFile(file, `${JSON.stringify(manifest, null, 1)}\n`);
console.log(Object.keys(STATES).join(', '), 'and the model');

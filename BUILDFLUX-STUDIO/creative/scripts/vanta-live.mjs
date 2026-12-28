/**
 * Opens VANTA's live keyboard in Chromium for taking pictures. Works without a graphics card, only slower.
 *
 *   const k75 = await openKeyboard();
 *   await k75.shoot('out.png', { t: 6.75 }, 1600, 900);
 */
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import esbuild from 'esbuild';

export async function openKeyboard() {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const { outputFiles } = await esbuild.build({ entryPoints: ['creative/showreel/vanta.ts'], bundle: true, write: false, format: 'iife', alias: { '@': path.resolve('src') } });
  const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(e.message));
  // nothing leaves the machine: the page and the model come from this folder
  await page.route('http://k75.local/**', async (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname === '/') return route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>k75</title>' });
    return route.fulfill({ body: await readFile(path.join('public', pathname)) });
  });
  await page.goto('http://k75.local/');
  await page.addScriptTag({ content: outputFiles[0].text });
  await page.waitForFunction(() => 'k75' in window, null, { timeout: 60_000 });
  return {
    async shoot(file, view, w, h, { over = 2, keys = {}, alone = false, edition = 0 } = {}) {
      const png = await page.evaluate((a) => window.k75.draw(...a), [view, w, h, over, keys, alone, edition]);
      await writeFile(file, Buffer.from(png, 'base64'));
    },
    close: () => browser.close(),
  };
}

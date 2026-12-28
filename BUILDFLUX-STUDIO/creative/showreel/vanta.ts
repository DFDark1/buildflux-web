/** VANTA's keyboard for pictures: any moment of the film, any view, any size. Runs in the browser that vanta-live.mjs opens. */
import { LinearSRGBColorSpace, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { follow, look } from '../../src/graphics/k75/camera';
import type { View } from '../../src/graphics/k75/place';
import { Product } from '../../src/graphics/k75/product';
import data from '../../src/graphics/k75/scene.json';

const canvas = document.createElement('canvas');
const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = LinearSRGBColorSpace;
renderer.setClearColor(0x000000);
const scene = new Scene();
const camera = new PerspectiveCamera();
const product = new Product(data, '/projects/vanta/live/');
let view: View = { t: 0 };
follow(product, () => view);

/**
 * `keys`: how far single keys are down, by number, as 0 to 1. Drawn `over` times larger and reduced, for
 * smooth edges. `alone`: only the keyboard, on nothing. `edition`: 0 Obsidian, 1 Chalk, 2 Cobalt.
 */
async function draw(v: View, w: number, h: number, over = 2, keys: Record<number, number> = {}, alone = false, edition = 0) {
  view = v;
  if (edition !== (product.paint?.to ?? 0)) {
    product.repaint(edition);
    for (let i = 0; i < 40; i++) product.tick(0.1);
  }
  renderer.setClearColor(0x000000, alone ? 0 : 1);
  renderer.setPixelRatio(1);
  renderer.setSize(w * over, h * over, false);
  const own = product as unknown as { depth: Float32Array; spark: Float32Array };
  own.depth.fill(0);
  own.spark.fill(0);
  for (const [i, k] of Object.entries(keys)) {
    own.depth[+i] = 3.8 * k;
    own.spark[+i] = k;
  }
  const aspect = w / h;
  look(camera, v, product.set(v.t), aspect);
  (product as unknown as { floor: { visible: boolean } }).floor.visible = !alone;
  renderer.render(scene, camera);
  const small = new OffscreenCanvas(w, h);
  const ctx = small.getContext('2d', { alpha: alone })!;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, w, h);
  const bytes = new Uint8Array(await (await small.convertToBlob({ type: 'image/png' })).arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 32768) s += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return btoa(s);
}

product.load().then(() => {
  scene.add(product.group);
  Object.assign(window, { k75: { draw } });
});

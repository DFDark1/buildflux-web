/** VANTA's keyboard for pictures: any moment of the film, any view, any size. Runs in the browser that vanta-live.mjs opens. */
import { LinearSRGBColorSpace, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { follow, look, raiseLetters } from '../../src/graphics/k75/camera';
import { choiceOf, lookOf } from '../../src/graphics/k75/looks';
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
let own_colours: Float32Array | undefined;
follow(product, () => view);

/**
 * `keys`: how far single keys are down, by number, as 0 to 1. Drawn `over` times larger and reduced, for
 * smooth edges. `alone`: only the keyboard, on nothing. `edition`: 0 Obsidian, 1 Chalk, 2 Cobalt, or a
 * look of its own like 'navy-sand-lime'.
 */
async function draw(v: View, w: number, h: number, over = 2, keys: Record<number, number> = {}, alone = false, edition: number | string = 0) {
  view = v;
  const ways = (product as unknown as { u: { uWays: { value: Float32Array }; uGain: { value: number } } }).u;
  own_colours ??= ways.uWays.value.slice();
  ways.uWays.value.set(own_colours);
  const custom = typeof edition === 'string' ? lookOf(choiceOf(edition)) : undefined;
  // a look of its own takes the place of Chalk or Cobalt, whichever is not on
  const to = custom ? (product.paint?.to === 2 ? 1 : 2) : (edition as number);
  if (custom) for (let i = 0; i < 9; i++) ways.uWays.value.set(custom.colours.slice(3 * i, 3 * i + 3), 9 * i + 3 * to);
  if (to !== (product.paint?.to ?? 0)) {
    product.repaint(to);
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
  if (custom) ways.uGain.value = 2 ** -custom.dim;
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
  raiseLetters(product);
  Object.assign(window, { k75: { draw } });
});

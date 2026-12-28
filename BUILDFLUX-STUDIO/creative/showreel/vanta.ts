/** VANTA's keyboard for pictures: any moment of the film, any view, any size. Runs in the browser that vanta-live.mjs opens. */
import { LinearSRGBColorSpace, PerspectiveCamera, Scene, WebGLRenderer } from 'three';
import { Product, aim } from '../../src/graphics/k75/product';
import type { View } from '../../src/graphics/k75/place';
import data from '../../src/graphics/k75/scene.json';

const canvas = document.createElement('canvas');
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = LinearSRGBColorSpace;
renderer.setClearColor(0x000000);
const scene = new Scene();
const camera = new PerspectiveCamera();
const product = new Product(data, '/projects/vanta/live/');
let view: View = { t: 0 };
const film = product.time.camera.bind(product.time);
product.time.camera = (t) => {
  const c = film(t);
  c[3] += view.az ?? 0;
  c[4] += view.el ?? 0;
  c[5] *= view.dist ?? 1;
  c[6] *= 1 - (view.centre ?? 0);
  return c;
};

/** `keys`: how far single keys are down, by number, as 0 to 1. Drawn `over` times larger and reduced, for smooth edges. */
async function draw(v: View, w: number, h: number, over = 2, keys: Record<number, number> = {}) {
  view = v;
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
  aim(camera, data, product.set(v.t), aspect);
  if (v.cover && aspect > 16 / 9) {
    camera.fov = (360 / Math.PI) * Math.atan(data.sensor / (2 * data.lens) / aspect);
    camera.updateProjectionMatrix();
  }
  camera.projectionMatrix.elements[9] = -(v.lift ?? 0);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  renderer.render(scene, camera);
  const small = new OffscreenCanvas(w, h);
  const ctx = small.getContext('2d', { alpha: false })!;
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

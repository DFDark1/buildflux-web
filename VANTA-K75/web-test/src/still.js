// Development view: one moment of the film at a fixed size. ?t=6.75&w=1280
import { PerspectiveCamera, Scene, WebGLRenderer, LinearSRGBColorSpace } from 'three';
import data from './scene.json';
import { Product, aim } from './product.js';

const q = new URLSearchParams(location.search);
const canvas = document.getElementById('stage');
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = LinearSRGBColorSpace;
renderer.setClearColor(0x000000);
const scene = new Scene();
const camera = new PerspectiveCamera();
const product = await new Product(data).load();
scene.add(product.group);
window.k75 = {
  product, renderer, camera, scene,
  draw(t, w = 1280, h = (w * 9) / 16) {
    renderer.setSize(w, h, false);
    aim(camera, data, product.set(t), w / h);
    renderer.render(scene, camera);
    return renderer.info.render;
  },
  async save(name) {
    const b = await new Promise((r) => canvas.toBlob(r, 'image/png'));
    return (await fetch('/__save?name=' + name, { method: 'POST', body: b })).status;
  },
  /** Stores the film as numbered pictures: drawn twice as large, then reduced for smooth edges. */
  async record(from = 0, to = data.end, fps = 30, w = 1280, h = 720) {
    const small = new OffscreenCanvas(w, h);
    const ctx = small.getContext('2d', { alpha: false });
    ctx.imageSmoothingQuality = 'high';
    const n = Math.round(to * fps);
    for (let i = Math.round(from * fps); i <= n; i++) {
      this.draw(i / fps, w * 2, h * 2);
      ctx.drawImage(canvas, 0, 0, w, h);
      const b = await small.convertToBlob({ type: 'image/jpeg', quality: 0.96 });
      await fetch(`/__save?type=jpg&name=clip_${String(i).padStart(4, '0')}`, { method: 'POST', body: b });
      document.title = `recording ${i} of ${n}`;
    }
    document.title = 'recorded';
  },
};
window.k75.draw(+(q.get('t') ?? 6.75), +(q.get('w') ?? 1280));
document.title = 'ready';

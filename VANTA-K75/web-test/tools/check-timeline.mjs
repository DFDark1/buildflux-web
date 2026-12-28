// Compares src/timeline.js with the reference values of scripts/web/timeline_samples.py
import { readFileSync } from 'node:fs';
import { Timeline } from '../src/timeline.js';

const T = new Timeline(JSON.parse(readFileSync('src/scene.json')));
const ref = JSON.parse(readFileSync('model/timeline-samples.json'));
const worst = {};
const cmp = (name, a, b, t) => {
  const d = Math.abs(a - b);
  if (!(name in worst) || d > worst[name][0] || Number.isNaN(d)) worst[name] = [d, t];
};
for (const r of ref) {
  const cam = T.camera(r.t);
  r.camera.forEach((v, i) => cmp(i < 3 ? 'camera target, mm' : i === 5 ? 'camera distance, mm' : i === 6 ? 'camera shift' : 'camera angle, deg', cam[i], v, r.t));
  T.status(r.t).forEach((v, i) => cmp('status', v, r.status[i], r.t));
  T.backlight(r.t).forEach((v, i) => cmp('backlight', v, r.backlight[i], r.t));
  T.sample(r.t).forEach((v, i) => cmp('sample, mm', v, r.sample[i], r.t));
  for (const n in r.layers) cmp('layers, mm', T.layer(r.t, n), r.layers[n], r.t);
  cmp('gasket slide, mm', T.gasketSlide(r.t), r.slide, r.t);
  cmp('screw drift, mm', T.screwDrift(T.layer(r.t, 'FASTENERS')), r.drift, r.t);
  cmp('hover, mm', T.hover(r.t), r.hover, r.t);
  T.fronts(r.t).forEach((v, i) => cmp('colour fronts, mm', v, r.fronts[i], r.t));
  T.keys(r.t);
  r.press.forEach((v, i) => cmp('key press, mm', T.press[i], v, r.t));
  r.cap.forEach((v, i) => cmp('cap lift, mm', T.cap[i], v, r.t));
  r.sw.forEach((v, i) => cmp('switch lift, mm', T.switchLift[i], v, r.t));
  r.phase.forEach((v, i) => cmp('colour phase', T.phase[i], v, r.t));
  const l = T.lights(r.t, cam);
  for (const n in r.lights) cmp('lamps', l[n], r.lights[n], r.t);
  cmp('exposure', T.exposure(), r.exposure, r.t);
}
let ok = true;
for (const [n, [d, t]] of Object.entries(worst)) {
  const good = d < (n.includes('camera') ? 0.05 : 1e-3);
  ok &&= good;
  console.log(good ? 'PASS' : 'FAIL', n.padEnd(22), 'largest difference', d.toExponential(1), 'at', t, 's');
}
console.log(ok ? 'DONE' : 'FAILED', ref.length, 'moments,', Object.keys(worst).length, 'channels');
process.exit(ok ? 0 : 1);

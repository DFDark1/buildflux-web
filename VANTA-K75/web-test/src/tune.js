// Development only: compares the live picture with stored Blender frames (model/ref) and searches
// better values for a few shading constants. Used from the console of still.html.
const cache = {};
async function reference(f) {
  if (cache[f]) return cache[f];
  const im = await createImageBitmap(await (await fetch(`/model/ref/${String(f).padStart(4, '0')}.png`)).blob());
  const c = new OffscreenCanvas(im.width, im.height).getContext('2d');
  c.drawImage(im, 0, 0);
  return (cache[f] = c.getImageData(0, 0, im.width, im.height));
}

/** mean difference (0..255), split into floor (upper and lower rim of the picture) and the rest */
export async function difference(k75, f) {
  const r = await reference(f);
  k75.draw(f / 24, r.width, r.height);
  const gl = k75.renderer.getContext();
  const p = new Uint8Array(r.width * r.height * 4);
  gl.readPixels(0, 0, r.width, r.height, gl.RGBA, gl.UNSIGNED_BYTE, p);
  let sum = 0; let sq = 0; let signed = 0;
  const w = r.width * 4;
  for (let y = 0; y < r.height; y++) {
    const a = (r.height - 1 - y) * w;
    for (let x = 0; x < w; x += 4) for (let c = 0; c < 3; c++) { const d = p[a + x + c] - r.data[y * w + x + c]; sum += Math.abs(d); sq += d * d; signed += d; }
  }
  const n = r.width * r.height * 3;
  return { mean: sum / n, signed: signed / n, psnr: 10 * Math.log10(65025 / (sq / n)) };
}

export async function total(k75, frames) {
  let s = 0;
  for (const f of frames) s += (await difference(k75, f)).mean;
  return s / frames.length;
}

/** Coordinate search. knobs: { name: [get, set, step] } */
export async function search(k75, frames, knobs, rounds = 3) {
  let best = await total(k75, frames);
  const log = [['start', +best.toFixed(3)]];
  for (let r = 0; r < rounds; r++) {
    for (const [name, knob] of Object.entries(knobs)) {
      for (const dir of [1, -1]) {
        for (;;) {
          const old = knob[0]();
          knob[1](old + dir * knob[2]);
          const now = await total(k75, frames);
          if (now < best - 0.002) best = now; else { knob[1](old); break; }
        }
      }
      knob[2] *= 0.5;
      log.push([name, +knob[0]().toFixed(4), +best.toFixed(3)]);
    }
  }
  return log;
}

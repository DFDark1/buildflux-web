// Measures how fast this device draws the film. Browsers show at most as many pictures per second
// as the display allows, so one picture says little. Instead the same moment is drawn 2, 4, 8 …
// times per displayed frame until the device is fully busy. Time divided by number is the honest
// time for one picture. Goal: 60 pictures per second, 16.7 ms each.

export const MOMENTS = [
  { id: 'power', title: 'Power on', t: 3.2 }, { id: 'hero', title: 'Hero view', t: 6.75 }, { id: 'switch', title: 'Magnetic switch', t: 12.55 },
  { id: 'inside', title: 'Open board', t: 21.2 }, { id: 'colour', title: 'Colours', t: 29.0 },
];
const GOAL = 1000 / 60;
const raf = () => new Promise((r) => { requestAnimationFrame(r); });
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

export async function runBench({ renderer, draw, progress }) {
  const gl = renderer.getContext();
  const rows = [];
  for (const m of MOMENTS) {
    progress(`Testing ${m.title.toLowerCase()}`);
    let ms = 0;
    let n = 1;
    for (; ; n *= 2) {
      const gaps = [];
      let last = await raf();
      for (let i = 0; i < 14; i++) {
        for (let k = 0; k < n; k++) draw(m.t + (i * n + k) * 0.0004);
        const now = await raf();
        if (i > 3) gaps.push(now - last);
        last = now;
      }
      ms = median(gaps) / n;
      if (median(gaps) > 40 || n >= 128) break;
    }
    await raf(); await raf();
    rows.push({ ...m, ms, n, time: `${ms.toFixed(ms < 10 ? 1 : 0)} ms`, possible: `${Math.round(1000 / ms)} per second` });
  }
  const worst = Math.max(...rows.map((r) => r.ms));
  const verdict = worst < GOAL * 0.5 ? 'Runs smoothly, with plenty in reserve.' : worst < GOAL * 0.85 ? 'Runs smoothly.' : worst < GOAL * 1.6 ? 'Just about fast enough. The page would lower its sharpness a little here.' : 'Too slow at this sharpness. The page lowers it step by step until it runs smoothly.';
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const device = `${renderer.domElement.width} × ${renderer.domElement.height} pixels. ${gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER)}`;
  const text = ['VANTA K75 HE browser test', device, navigator.userAgent, ...rows.map((r) => `${r.title}: ${r.ms.toFixed(2)} ms per picture`), verdict].join('\n');
  return { rows, verdict, device, text };
}

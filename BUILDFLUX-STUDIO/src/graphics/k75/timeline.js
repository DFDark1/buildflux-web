// The choreography in the browser. Same functions as scripts/motion/timeline.py; all numbers
// come from scene.json, which is exported from there. tools/check-timeline.mjs compares both.
// Lengths in millimetres, angles in degrees, time in seconds.

const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);

/** 0 before a, 1 after b, with zero speed and acceleration at both ends. */
export function ramp(t, a, b) {
  const x = clamp01((t - a) / (b - a));
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export const bell = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));

export class Timeline {
  constructor(scene) {
    this.s = scene;
    this.n = scene.keys.length;
    const xs = scene.keys.map((k) => k.x);
    const lo = Math.min(...xs);
    const hi = Math.max(...xs);
    this.x01 = xs.map((x) => (x - lo) / (hi - lo));
    this.diagonal = scene.keys.map((k) => k.x * scene.dir[0] + k.u * scene.dir[1] - scene.s0);
    // per key: press, lift of the cap, lift of the switch (mm), colour phase 0..3
    this.press = new Float32Array(this.n);
    this.cap = new Float32Array(this.n);
    this.switchLift = new Float32Array(this.n);
    this.phase = new Float32Array(this.n);
    this.#preparePoses();
  }

  // -- camera ------------------------------------------------------------------------
  #preparePoses() {
    const P = this.s.poses.map((p) => { const q = p.slice(1); q[5] = Math.log(q[5]); return q; });
    const x = this.s.poses.map((p) => p[0]);
    const m = P.map((p) => p.map(() => 0));
    for (let i = 1; i < P.length - 1; i++) {
      const h0 = x[i] - x[i - 1];
      const h1 = x[i + 1] - x[i];
      for (let c = 0; c < 7; c++) {
        const a = (P[i][c] - P[i - 1][c]) / h0;
        const b = (P[i + 1][c] - P[i][c]) / h1;
        const w1 = 2 * h1 + h0;
        const w2 = h1 + 2 * h0;
        if (a * b > 0) m[i][c] = (w1 + w2) / (w1 / a + w2 / b);
      }
    }
    this.pose = { P, x, m };
    // weights that round the changes of speed
    const n = 24;
    const step = (4 * this.s.smooth) / n;
    this.taps = [];
    let sum = 0;
    for (let i = -n; i <= n; i++) {
      const g = Math.exp(-0.5 * ((i * step) / this.s.smooth) ** 2);
      this.taps.push([i * step, g]);
      sum += g;
    }
    this.taps.forEach((k) => { k[1] /= sum; });
  }

  #pose(t, out, weight) {
    const { P, x, m } = this.pose;
    const q = Math.min(Math.max(t, 0), this.s.end);
    let i = x.length - 2;
    while (i > 0 && q < x[i]) i--;
    const H = x[i + 1] - x[i];
    const s = clamp01((q - x[i]) / H);
    const a = (1 + 2 * s) * (1 - s) ** 2;
    const b = s * (1 - s) ** 2 * H;
    const c = s * s * (3 - 2 * s);
    const d = s * s * (s - 1) * H;
    for (let k = 0; k < 7; k++) out[k] += weight * (a * P[i][k] + b * m[i][k] + c * P[i + 1][k] + d * m[i + 1][k]);
  }

  /** target x, y, z, azimuth, elevation, distance, shift */
  camera(t) {
    const out = [0, 0, 0, 0, 0, 0, 0];
    for (const [dt, w] of this.taps) this.#pose(t + dt, out, w);
    out[5] = Math.exp(out[5]);
    return out;
  }

  /** How far the camera has moved round the board and up, compared with the hero view. */
  turn(cam) {
    return [cam[3] - this.s.hero[3], cam[4] - this.s.hero[4]];
  }

  // -- scene 1 -----------------------------------------------------------------------
  status(t) {
    return this.s.statusOn.map((a) => ramp(t, a, a + 0.3));
  }

  /** level, radius of the lit area in mm */
  backlight(t) {
    const [a, b] = this.s.wave.t;
    const x = clamp01((t - a) / (b - a));
    return [1 - ramp(t, 4.4, 6), -40 + (this.s.wave.r + 40) * (x * x * (3 - 2 * x)) ** 0.85];
  }

  // -- scene 2 -----------------------------------------------------------------------
  /** lift of the rear half, lift of the front half, field lines 0..1, shown */
  sample(t) {
    const { rise, split, sink, lift } = this.s;
    const up = ramp(t, ...rise);
    return [lift * up * (1 - ramp(t, ...sink)), lift * up * (1 - ramp(t, ...split)), bell(t, 10.8, 11.5, 14.45, 14.8), t >= 7.45 && t <= 16.15 ? 1 : 0];
  }

  // -- scene 3 -----------------------------------------------------------------------
  #part(t, start, dur, delay = 0) {
    const a = this.s.open + start + delay;
    if (t < this.s.close) return ramp(t, a, a + dur);
    return ramp(this.s.hold - (t - this.s.close) * this.s.closeSpeed, a, a + dur);
  }

  layer(t, name) {
    const [s, d] = this.s.windows[name];
    return this.#part(t, s, d) * this.s.travel[name];
  }

  gasketSlide(t) { return this.#part(t, 3, 0.85) * this.s.gasketSlide; }

  screwDrift(d) { return d * this.s.tan * (1 - ramp(-d, 34, 92)); }

  hover(t) { return this.s.float * ramp(t, 16.4, 18.2) * (1 - ramp(t, 24.6, 26)); }

  // -- scene 4 -----------------------------------------------------------------------
  fronts(t) { return this.s.waves.map((w) => this.s.speed * (t - w - this.s.down)); }

  /** Fills press, cap, switchLift and phase for all keys. */
  keys(t) {
    const { waves, speed, dip, down, up, windows, travel, presses, travelMm, sampleKey } = this.s;
    const [cs, cd, cw] = windows.KEYCAPS;
    const [ss, sd, sw] = windows.SWITCHES;
    for (let i = 0; i < this.n; i++) {
      let p = 0;
      let c = 0;
      for (const w of waves) {
        const tau = t - w - this.diagonal[i] / speed;
        p += dip * ramp(tau, 0, down) * (1 - ramp(tau, down, down + up));
        c += ramp(tau, down - 0.05, down + 0.07);
      }
      this.press[i] = p;
      this.phase[i] = c;
      this.cap[i] = this.#part(t, cs, cd, cw * this.x01[i]) * travel.KEYCAPS;
      this.switchLift[i] = this.#part(t, ss, sd, sw * this.x01[i]) * travel.SWITCHES;
    }
    this.press[sampleKey] += travelMm * Math.max(...presses.map((q) => bell(t, ...q)));
  }

  /** How much of the board wears colourway i. Call keys(t) first. */
  share(i) {
    let s = 0;
    for (let k = 0; k < this.n; k++) s += clamp01(1 - Math.abs(this.phase[k] - i));
    return s / this.n;
  }

  // -- light -------------------------------------------------------------------------
  lights(t, cam) {
    const away = bell(t, 7.6, 9, 14.7, 16.3);
    const dark = 1 - 0.93 * away;
    const black = 1 - away;
    const opened = bell(t, 16.6, 18.4, 24, 25.8);
    const on = (a, b) => ramp(t, a, b) * dark;
    const hint = 0.045 * ramp(t, 1.5, 3);
    const s = bell(t, 8, 9.4, 14.7, 15.9);
    const v = {
      Chamfer_Front: on(3.3, 4.6), Front_Edge: on(3.5, 4.8), Chamfer_Right: on(3.1, 4.4), Rear_Rim: hint + (1 - hint) * on(3.9, 5.2),
      Top_Sheen: on(4.3, 5.8), Overhead_Key: on(4.4, 5.9), Cap_Fronts: on(4.5, 6),
      Floor_Glow: ramp(t, 4.2, 6) * black, Backdrop_Glow: ramp(t, 4.2, 6) * black * (1 + 1.6 * opened), World: on(4.2, 6),
      Stack_Key: opened, Stack_Rim: opened, Stack_Fill: opened, Stack_Plate: opened, Sample_Key: s, Sample_Fill: s, Sample_Back: s, Sample_Front: s,
    };
    const near = 1 - ramp(Math.abs(this.turn(cam)[0]), 3, 24);
    for (const n of this.s.floorCopy) v[n + '_Floor'] = v[n] * near;
    return v;
  }

  /** Stops. Call keys(t) first. */
  exposure() { return -0.5 * this.share(1) - 0.05 * this.share(2); }
}

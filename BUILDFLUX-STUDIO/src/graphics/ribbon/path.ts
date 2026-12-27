/**
 * The centre line of the FORM / 03 sculpture from the MARGIN project.
 *
 * Control points, spline and twist are taken unchanged from the project's own Blender source
 * (MARGIN/creative/blender/ribbon.py and form03.py), so the object on this site is the sculpture
 * and not a likeness of it. Blender is z-up; everything returned here is y-up with +z towards
 * the viewer.
 */
type V3 = [number, number, number];

const PATH: V3[] = [
  [-1.08, -0.62, 0.98], [-0.98, -0.48, 1.4], [-0.56, -0.22, 1.8], [0.06, 0.02, 1.95],
  [0.66, 0.2, 1.72], [0.93, 0.28, 1.22], [0.74, 0.22, 0.76], [0.3, 0.08, 0.53],
  [-0.22, -0.1, 0.47], [-0.62, -0.29, 0.31], [-0.79, -0.45, -0.09], [-0.62, -0.55, -0.49],
  [-0.22, -0.54, -0.66], [0.4, -0.32, -0.69], [1.06, 0.04, -0.94], [1.31, 0.28, -1.5],
  [0.96, 0.32, -2.02], [0.3, 0.14, -2.27], [-0.46, -0.16, -2.21], [-1.04, -0.54, -1.87],
  [-1.3, -0.94, -1.36],
];
const TWIST_U = [0, 0.1, 0.24, 0.36, 0.44, 0.52, 0.64, 0.76, 0.9, 1];
const TWIST_DEG = [10, 28, 92, 150, 177, 185, 206, 266, 322, 346];

export const LANES = 7;
export const SPACING = 0.114;
export const RADIUS = SPACING * 0.5 * 0.985;
export const SAMPLES = 320;

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.max(Math.hypot(a[0], a[1], a[2]), 1e-6);
  return [a[0] / l, a[1] / l, a[2] / l];
};

function interp(x: number, xs: ArrayLike<number>, ys: ArrayLike<number>): number {
  const n = xs.length;
  if (x <= xs[0]!) return ys[0]!;
  if (x >= xs[n - 1]!) return ys[n - 1]!;
  let lo = 0;
  let hi = n - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (xs[m]! <= x) lo = m;
    else hi = m;
  }
  return ys[lo]! + ((ys[hi]! - ys[lo]!) * (x - xs[lo]!)) / (xs[hi]! - xs[lo]!);
}

/** Natural cubic spline through the control points, resampled to equal arc length. */
function spline(samples: number): V3[] {
  const n = PATH.length;
  const t = [0];
  for (let i = 1; i < n; i++) t.push(t[i - 1]! + Math.sqrt(Math.hypot(...sub(PATH[i]!, PATH[i - 1]!))));
  const h = t.slice(1).map((v, i) => v - t[i]!);
  const m: V3[] = PATH.map(() => [0, 0, 0]);
  for (const k of [0, 1, 2] as const) {
    const c = new Float64Array(n);
    const d = new Float64Array(n);
    for (let i = 1; i < n - 1; i++) {
      const a = h[i - 1]!;
      const r = 6 * ((PATH[i + 1]![k] - PATH[i]![k]) / h[i]! - (PATH[i]![k] - PATH[i - 1]![k]) / a);
      const w = 2 * (a + h[i]!) - a * c[i - 1]!;
      c[i] = h[i]! / w;
      d[i] = (r - a * d[i - 1]!) / w;
    }
    for (let i = n - 2; i > 0; i--) m[i]![k] = d[i]! - c[i]! * m[i + 1]![k];
  }
  const N = samples * 8;
  const fine: V3[] = [];
  const arc = new Float64Array(N);
  let i = 0;
  for (let j = 0; j < N; j++) {
    const q = (t[n - 1]! * j) / (N - 1);
    while (i < n - 2 && q >= t[i + 1]!) i++;
    const hi = h[i]!;
    const u = q - t[i]!;
    const v = t[i + 1]! - q;
    const at = (k: 0 | 1 | 2) =>
      (m[i]![k] * v ** 3 + m[i + 1]![k] * u ** 3) / (6 * hi) +
      (PATH[i]![k] / hi - (m[i]![k] * hi) / 6) * v +
      (PATH[i + 1]![k] / hi - (m[i + 1]![k] * hi) / 6) * u;
    const p: V3 = [at(0), at(1), at(2)];
    fine.push(p);
    arc[j] = j ? arc[j - 1]! + Math.hypot(...sub(p, fine[j - 1]!)) : 0;
  }
  const axes = [0, 1, 2].map((k) => fine.map((p) => p[k]!));
  return Array.from({ length: samples }, (_, j) => {
    const s = (arc[N - 1]! * j) / (samples - 1);
    return axes.map((a) => interp(s, arc, a)) as V3;
  });
}

function twistCurve(): (u: number) => number {
  const N = 1000;
  const K = 151;
  const half = 75;
  const u = Float64Array.from({ length: N }, (_, i) => i / (N - 1));
  const raw = u.map((x) => interp(x, TWIST_U, TWIST_DEG));
  const kernel = Float64Array.from({ length: K }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (K - 1)));
  const sum = kernel.reduce((a, b) => a + b, 0);
  const out = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    let v = 0;
    for (let k = 0; k < K; k++) v += raw[Math.min(N - 1, Math.max(0, i + k - half))]! * kernel[k]!;
    out[i] = v / sum;
  }
  return (x) => (interp(x, u, out) * Math.PI) / 180;
}

export interface RibbonPath {
  /** centre line, xyz per sample, y-up */
  center: Float32Array;
  /** unit vector from one lane to the next, xyz per sample, y-up */
  side: Float32Array;
  /** RGBA32F texture data: row 0 centre, row 1 side */
  texture: Float32Array;
}

let cached: RibbonPath | null = null;

export function ribbonPath(): RibbonPath {
  if (cached) return cached;
  const c = spline(SAMPLES);
  const twist = twistCurve();
  const center = new Float32Array(SAMPLES * 3);
  const side = new Float32Array(SAMPLES * 3);
  const texture = new Float32Array(SAMPLES * 2 * 4);
  let prev: V3 | null = null;
  for (let i = 0; i < SAMPLES; i++) {
    const t = norm(sub(c[Math.min(SAMPLES - 1, i + 1)]!, c[Math.max(0, i - 1)]!));
    let w = norm(cross(t, [0, 1, 0]));
    if (prev && dot(w, prev) < 0) w = [-w[0], -w[1], -w[2]];
    prev = w;
    const n = cross(w, t);
    const a = twist(i / (SAMPLES - 1));
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const s: V3 = [w[0] * cos + n[0] * sin, w[1] * cos + n[1] * sin, w[2] * cos + n[2] * sin];
    // Blender (x, y, z) to y-up (x, z, -y)
    const C = [c[i]![0], c[i]![2], -c[i]![1]];
    const S = [s[0], s[2], -s[1]];
    center.set(C, i * 3);
    side.set(S, i * 3);
    texture.set(C, i * 4);
    texture.set(S, (SAMPLES + i) * 4);
  }
  cached = { center, side, texture };
  return cached;
}

/** A point on the surface: which tube, and how far along it (0 to 1). */
export interface SurfacePoint {
  lane: number;
  u: number;
}

export function lanePoint({ lane, u }: SurfacePoint): V3 {
  const { center, side } = ribbonPath();
  const x = Math.min(1, Math.max(0, u)) * (SAMPLES - 1);
  const i = Math.min(SAMPLES - 2, Math.floor(x));
  const t = x - i;
  const o = (lane - (LANES - 1) / 2) * SPACING;
  const at = (k: number) => {
    const a = center[i * 3 + k]! + side[i * 3 + k]! * o;
    const b = center[(i + 1) * 3 + k]! + side[(i + 1) * 3 + k]! * o;
    return a + (b - a) * t;
  };
  return [at(0), at(1), at(2)];
}

/** Horizontal extent of the turned sculpture, in object units. This is what the letters make room for. */
export function extentAt(angle: number, twist = 0): { min: number; max: number } {
  const { center, side } = ribbonPath();
  const half = ((LANES - 1) / 2) * SPACING;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < SAMPLES; i += 5) {
    const a = angle + twist * center[i * 3 + 1]!;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const x = center[i * 3]! * cos + center[i * 3 + 2]! * sin;
    const w = Math.abs(side[i * 3]! * cos + side[i * 3 + 2]! * sin) * half + RADIUS;
    if (x - w < min) min = x - w;
    if (x + w > max) max = x + w;
  }
  return { min, max };
}

/** Vertical extent. Independent of rotation about the vertical axis. */
export const TOP = 1.95 + SPACING * 3.4;
export const BOTTOM = -2.27 - SPACING * 3.4;

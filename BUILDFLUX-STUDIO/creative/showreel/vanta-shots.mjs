/**
 * VANTA's shots in the reel. Each is a stretch of the approved film: which second frame f shows, and
 * from where. The portrait cut turns the board, so it stands as tall as the picture.
 */
const clamp = (x) => Math.min(1, Math.max(0, x));
const ease = (t, a, b) => {
  const x = clamp((t - a) / (b - a));
  return x * x * x * (x * (x * 6 - 15) + 10);
};
const mix = (a, b, k) => a + (b - a) * k;

/** A curve through [frame, second] points that never runs backwards and never jerks (Fritsch-Carlson). */
function through(points) {
  const d = points.slice(1).map(([x, y], i) => (y - points[i][1]) / (x - points[i][0]));
  const m = points.map((_, i) => (i === 0 ? d[0] : i === d.length ? d.at(-1) : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i])));
  return (f) => {
    const i = Math.max(0, Math.min(d.length - 1, points.findIndex(([x]) => x > f) - 1 + (f >= points.at(-1)[0] ? points.length : 0)));
    const [x0, y0] = points[i];
    const [x1, y1] = points[i + 1];
    const h = x1 - x0;
    const s = clamp((f - x0) / h);
    return (1 + 2 * s) * (1 - s) ** 2 * y0 + s * (1 - s) ** 2 * h * m[i] + s * s * (3 - 2 * s) * y1 + s * s * (s - 1) * h * m[i + 1];
  };
}

const light = through([[0, 0.35], [15, 1.5], [48, 4.15], [66, 5.9], [75, 6.55]]);
const open = through([[0, 17.7], [40, 20.9], [51, 21.35]]);

export const vantaShots = {
  // three bars, the light runs across the legends, the studio comes on
  'k75-light': {
    frames: 76,
    view: (f, tall) => {
      const t = light(f);
      const e = ease(t, 3.4, 6.4);
      return tall ? { t, centre: 1, az: 30 * e, el: 12 * e, dist: mix(0.95, 0.54, e) } : { t };
    },
  },
  // the key goes down, the magnet reaches the sensor
  'k75-switch': {
    frames: 36,
    view: (f, tall) => {
      const k = f / 35;
      return { t: mix(11.3, 12.62, k), centre: 1, lift: tall ? 0.03 : 0.09, dist: tall ? mix(0.58, 0.54, k) : mix(0.84, 0.78, k) };
    },
  },
  // everything comes apart
  'k75-open': {
    frames: 52,
    view: (f, tall) => ({ t: open(f), centre: tall ? 1 : 0.8, dist: tall ? mix(0.78, 0.7, f / 51) : mix(0.98, 0.93, f / 51) }),
  },
  // Chalk turns into Cobalt, and the camera goes in until there is nothing but Cobalt
  'k75-wave': {
    frames: 44,
    view: (f, tall) => {
      const near = ease(f, 14, 47);
      const t = mix(29.6, 31.75, f / 43);
      return tall ? { t, centre: 1, az: 75, dist: mix(0.62, 0.27, near) } : { t, centre: 1, dist: mix(0.98, 0.36, near) };
    },
  },
};

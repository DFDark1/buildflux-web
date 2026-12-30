/**
 * The STUDIO 08 ident from MARGIN, drawn by the project's own routine (src/graphics/studio08.ts there),
 * with one correction: there the two circles of the 8 cross each other.
 * The numerals are concentric lanes; each lane has a gap that travels once around and closes again.
 */
const RINGS = 7;
const STEP = 0.0235;
/** the circles of the 8: as high together as the 0, with the space between two rings between them */
const HIGH = 0.372;
export const CIRCLE = (4 * HIGH - 2 * STEP) / 8;
export const UPPER = { x: 0.712, y: 0.5 - HIGH + CIRCLE };
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

/** `time` counts loops. Draws into a square of side S at the current origin. */
export function drawStudio08(ctx: CanvasRenderingContext2D, S: number, time: number, light = '#f6f6f3') {
  const step = S * STEP;
  ctx.lineWidth = step * 0.62;
  ctx.lineCap = 'butt';
  const shapes = [
    { x: 0.282, y: 0.5, a: 0.188, b: HIGH, dir: 1, lag: 0 },
    { ...UPPER, a: CIRCLE, b: CIRCLE, dir: -1, lag: 0.05 },
    { x: UPPER.x, y: 1 - UPPER.y, a: CIRCLE, b: CIRCLE, dir: 1, lag: 0.1 },
  ];
  shapes.forEach((s, n) => {
    for (let i = 0; i < RINGS; i++) {
      const a = s.a * S - i * step;
      const b = s.b * S - i * step;
      const h = b - a;
      const len = 2 * Math.PI * a + 4 * h;
      const local = (((time - i * 0.036 - s.lag) % 1) + 1) % 1;
      const p = ease(local / 0.6);
      const gap = Math.sin(Math.PI * p) * (0.2 + i * 0.035) * len;
      ctx.setLineDash(gap > step * 0.28 ? [len - gap, gap] : []);
      ctx.lineDashOffset = -s.dir * p * len;
      ctx.strokeStyle = n === 1 && i === 2 ? '#caff49' : light;
      const cx = s.x * S;
      const cy = s.y * S;
      ctx.beginPath();
      ctx.arc(cx, cy - h, a, Math.PI, 0);
      ctx.lineTo(cx + a, cy + h);
      ctx.arc(cx, cy + h, a, 0, Math.PI);
      ctx.closePath();
      ctx.stroke();
    }
  });
  ctx.setLineDash([]);
}

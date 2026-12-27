export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** where v is between a and b, as 0 to 1 */
export const span = (v: number, a: number, b: number) => clamp((v - a) / (b - a));
export const smooth = (t: number) => t * t * (3 - 2 * t);
export const smoother = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
export const outExpo = (t: number) => (t >= 1 ? 1 : 1 - 2 ** (-10 * t));
export const outQuint = (t: number) => 1 - (1 - t) ** 5;
export const inOut = (t: number) => (t < 0.5 ? 8 * t ** 4 : 1 - (-2 * t + 2) ** 4 / 2);

/** Frame-rate independent approach: covers `rate` of the remaining way per 1/60 s. */
export const approach = (from: number, to: number, rate: number, dt: number) => to + (from - to) * (1 - rate) ** (dt * 60);

/** Damped spring, integrated in small steps so it is stable at any frame rate. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public to = x,
    private stiffness = 170,
    private damping = 22,
  ) {}
  step(dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      this.v += (-this.stiffness * (this.x - this.to) - this.damping * this.v) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  set(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
  get still() {
    return Math.abs(this.v) < 0.001 && Math.abs(this.x - this.to) < 0.0005;
  }
}

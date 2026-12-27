/**
 * Where the name goes, for any stage size. Shared by the server, the inline script that runs
 * before the first paint, and the live stage, so all three agree to the pixel.
 * Stringified into the page: it may only use its arguments.
 */
export interface TitleMetrics {
  tall: boolean;
  x: number;
  y: number;
  w: number;
  h: number;
  /** stem and gap */
  s: number;
  g: number;
  /** height of the FLUX row in the portrait composition */
  low: number;
  /** CSS px per unit of the sculpture, and the height of its origin on the stage */
  size: number;
  cy: number;
}

export function titleMetrics(W: number, H: number, pad: number, nav: number, foot: number): TitleMetrics {
  const OBJECT = 4.777; // height of the sculpture in its own units
  const TOP = 2.245; // of which above its origin
  const WIDE = 2.72; // width in the pose that completes the B
  const OVER = 1.045; // round shapes stand slightly taller than flat ones
  const tall = W < 700 || W / H < 0.86;
  const x = pad;
  const y = nav + (tall ? 6 : 2);
  const w = W - pad * 2;
  const room = Math.max(170, H - y - foot);
  let s: number;
  let g: number;
  let h: number;
  let low = 0;
  let high: number;
  if (tall) {
    s = Math.max(16, w * 0.062);
    g = s * 0.34;
    high = Math.min((((w * 0.53) / WIDE) * OBJECT) / OVER, (room - g) * 0.68);
    low = Math.min(room - high - g, w * 0.5);
    h = high + g + low;
  } else {
    h = Math.min(room, ((w * 0.36) / WIDE) * OBJECT);
    s = h * 0.1;
    g = s * 0.3;
    high = h;
  }
  const size = (high * OVER) / OBJECT;
  return { tall, x, y, w, h, s, g, low, size, cy: y + high / 2 + (TOP - OBJECT / 2) * size };
}

/** The pose that completes the B, the pose in which the object is a line, and the campaign pose. */
export const LETTER = (14 * Math.PI) / 180;
export const LINE = (65 * Math.PI) / 180;
export const CAMPAIGN = (-19 * Math.PI) / 180;

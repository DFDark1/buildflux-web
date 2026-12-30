/**
 * The drawn shots of the reel, in two formats: landscape (1600 × 900) and portrait (900 × 1600).
 * Runs in a browser page; window.draw(shot, frame, frames) renders one frame.
 *
 * On the page the film fills the window. Everything that must stay readable therefore keeps inside
 * the part that a 4:3 screen (landscape) or a tall phone (portrait) still shows.
 */
import { inOut, mix, outQuint, smooth, smoother, span } from '../../src/animations/math';
import { composeTitle, glyphs } from '../../src/graphics/letterforms';
import { extentAt } from '../../src/graphics/ribbon/path';
import { RibbonRenderer, type Pose } from '../../src/graphics/ribbon/renderer';
import { PAPER } from '../../src/graphics/ribbon/rigs';
import { CIRCLE, UPPER, drawStudio08 } from './studio08';

/** the sculpture completes the B at the first angle, and is almost a line at the second */
const LETTER = (14 * Math.PI) / 180;
const LINE = (65 * Math.PI) / 180;

const tall = innerHeight > innerWidth;
const W = tall ? 900 : 1600;
const H = tall ? 1600 : 900;
const PAPER_BG = '#f1efea';
const INK = '#0c0c0d';

document.body.innerHTML = `<canvas id="flat" width="${W}" height="${H}"></canvas><div id="metal"></div>`;
const flat = (document.getElementById('flat') as HTMLCanvasElement).getContext('2d')!;
const host = document.getElementById('metal')!;
(globalThis as { buildfluxInsist?: boolean }).buildfluxInsist = true;
const ribbon = new RibbonRenderer(host, 'high');
ribbon.resize(W, H, 2);
const G = glyphs();

function ground(color: string) {
  flat.setTransform(1, 0, 0, 1, 0, 0);
  flat.fillStyle = color;
  flat.fillRect(0, 0, W, H);
}
const metal = (pose: Pose | null) => {
  host.style.visibility = pose ? 'visible' : 'hidden';
  if (pose) ribbon.render(pose, PAPER);
};

/** the single line the film starts and ends with */
const FIRST = tall ? { x: 146, y: 380, w: 84, h: 840 } : { x: 568, y: 130, w: 64, h: 640 };
/** the name at the end */
const NAME = tall ? { x: 96, y: 316, w: 708, h: 968, s: 50, g: 15 } : { x: 212, y: 156, w: 1176, h: 588, s: 56, g: 17 };
/** where the dividing line of the comparison stands in the last frame before the name */
const LINE_AT = tall ? 262 : 447;
/** the two versions, for the portrait film */
const pictures: HTMLImageElement[] = [];
/** landscape pixels to pixels of this film */
const zoom = tall ? H / 900 : 1;
const sizeOf = (h: number) => (h * 1.045) / 4.777;
const middleOf = (y: number, h: number) => y + h / 2 + (2.245 - 4.777 / 2) * sizeOf(h);

/** AUREL's photographs, by the name of their shot */
const photos: Record<string, HTMLImageElement> = {};
/**
 * Slow moves over AUREL's photographs, which have more than twice the pixels this film needs. From and
 * to: the middle of what is seen and its size, all as shares of the photograph. The size is a width in
 * landscape and a height in portrait.
 */
type Look = [x: number, y: number, size: number];
const MOVES: Record<string, { wide: [Look, Look]; tall: [Look, Look] }> = {
  'aurel-wheel': { wide: [[0.47, 0.52, 0.6], [0.465, 0.545, 0.42]], tall: [[0.47, 0.5, 0.98], [0.465, 0.54, 0.74]] },
  'aurel-leather': { wide: [[0.36, 0.34, 0.6], [0.5, 0.42, 0.6]], tall: [[0.36, 0.46, 0.88], [0.52, 0.5, 0.88]] },
  'aurel-apart': { wide: [[0.36, 0.45, 0.62], [0.62, 0.52, 0.62]], tall: [[0.2, 0.44, 0.74], [0.78, 0.52, 0.74]] },
  'aurel-whole': { wide: [[0.69, 0.5, 0.54], [0.59, 0.44, 0.82]], tall: [[0.6, 0.5, 0.98], [0.71, 0.5, 0.98]] },
};
function photo(name: string, f: number, n: number) {
  metal(null);
  const img = photos[name]!;
  const [from, to] = MOVES[name]![tall ? 'tall' : 'wide'];
  // it is already moving when it is cut in, and still moving when it is cut off
  const k = f / (n - 1);
  const size = from[2] * (to[2] / from[2]) ** k;
  const [w, h] = tall ? [(size * img.height * W) / H, size * img.height] : [size * img.width, (size * img.width * H) / W];
  const x = Math.min(img.width - w, Math.max(0, mix(from[0], to[0], k) * img.width - w / 2));
  const y = Math.min(img.height - h, Math.max(0, mix(from[1], to[1], k) * img.height - h / 2));
  flat.setTransform(1, 0, 0, 1, 0, 0);
  flat.imageSmoothingQuality = 'high';
  flat.drawImage(img, x, y, w, h, 0, 0, W, H);
}

const shots: Record<string, (f: number, n: number) => void> = {
  ...Object.fromEntries(Object.keys(MOVES).map((name) => [name, (f: number, n: number) => photo(name, f, n)])),

  /** the first line opens until there is nothing but black, and VANTA begins in it */
  line(f, n) {
    ground(PAPER_BG);
    metal(null);
    const open = inOut(span(f, 3, n - 1));
    const x = mix(FIRST.x, 0, open);
    const y = mix(FIRST.y, 0, open);
    flat.fillStyle = `rgb(${mix(12, 0, open)} ${mix(12, 0, open)} ${mix(13, 0, open)})`;
    flat.fillRect(x, y, mix(FIRST.x + FIRST.w, W, open) - x, mix(FIRST.y + FIRST.h, H, open) - y);
  },

  /** seven tubes become seven rings; the last ring lands where the lid of the jar will be */
  rings(f, n) {
    ground('#101013');
    metal(null);
    const out = outQuint(span(f, 0, 24));
    const into = inOut(span(f, 22, n - 1));
    const full = tall ? 960 : 1040;
    const lid = (394 / CIRCLE) * zoom;
    const S = into > 0 ? mix(full, lid, into) : Math.exp(mix(Math.log(5200), Math.log(full), out));
    const at = into > 0 ? { x: mix(0.5, UPPER.x, into), y: mix(0.5, UPPER.y, into) } : { x: mix(0.2, 0.5, out), y: 0.5 };
    flat.setTransform(1, 0, 0, 1, W / 2 - at.x * S, H / 2 - at.y * S);
    drawStudio08(flat, S, mix(0.2, 0.9, f / (n - 1)));
  },

  /** portrait only: MARGIN's two versions of the picture, and the line between them */
  compare(f, n) {
    ground(PAPER_BG);
    metal(null);
    const w = 740; // what the tallest phones still show
    const h = (w * 5) / 4;
    const x = (W - w) / 2;
    const y = (H - h) / 2;
    const at = f < 10 ? mix(W, 560, inOut(span(f, 0, 9))) : mix(mix(560, 742, inOut(span(f, 14, 34))), LINE_AT, inOut(span(f, 36, n - 6)));
    const [before, after] = pictures;
    flat.drawImage(after!, x, y, w, h);
    flat.save();
    flat.beginPath();
    flat.rect(0, 0, at, H);
    flat.clip();
    flat.drawImage(before!, x, y, w, h);
    flat.restore();
    flat.fillStyle = INK;
    flat.fillRect(at, 0, 3, H);
  },

  /** the line of the comparison becomes the stem, the name opens, and closes into the first line again */
  name(f, n) {
    ground(PAPER_BG);
    const m = NAME;
    // in portrait the last row stands under the B, so the stem is shorter than the whole name
    const low = tall ? m.h * 0.35 : 0;
    const stem = tall ? m.h - low - m.g : m.h;
    const land = inOut(span(f, 0, 15));
    const open = inOut(span(f, 9, 40)) * (1 - inOut(span(f, 74, n - 7)));
    const home = smoother(span(f, 78, n - 4));
    const size = sizeOf(stem);
    const cy = middleOf(m.y, stem);
    const angle = mix(LINE + 0.4, LETTER, open) + Math.sin(f * 0.05) * 0.05 * open;
    const ext = extentAt(angle);
    const curve = (ext.max - ext.min) * size;
    const t = composeTitle(G, { ...m, low, curve, open, tall });
    const shift = mix(0, FIRST.x - m.x, home);
    const grow = smoother(span(f, 7, 16)) * (1 - smoother(span(f, n - 16, n - 5)));
    // closing: everything slides in behind the stem
    const reach = mix(W, FIRST.w, smoother(span(f, n - 18, n - 4)));
    const fold = tall ? mix(H, m.y + stem, smoother(span(f, n - 24, n - 12))) : H;
    flat.save();
    flat.beginPath();
    flat.rect(m.x + shift, 0, reach, fold);
    flat.clip();
    flat.translate(shift, 0);
    flat.fillStyle = INK;
    if (f > 8) t.paths.slice(1).forEach((d) => flat.fill(new Path2D(d)));
    flat.restore();
    const line = { x: mix(LINE_AT, m.x + shift, land), y: mix(0, m.y, land), w: mix(3, m.s, land), h: mix(H, stem, land) };
    flat.fillStyle = INK;
    flat.fillRect(line.x, mix(line.y, FIRST.y, home), mix(line.w, FIRST.w, home), mix(line.h, FIRST.h, home));
    host.style.clipPath = reach < W ? `inset(0 ${W - (m.x + shift + reach)}px 0 0)` : '';
    metal(grow > 0.01 ? { angle, twist: (1 - open) * 0.3, tilt: 0, x: m.x + shift + m.s + m.g - ext.min * size, y: cy, size, grow, shadow: smooth(open) } : null);
  },
};

declare global {
  interface Window {
    draw(shot: string, f: number, n: number): void;
    load(sources: string[]): Promise<void>;
    loadPhoto(name: string, source: string): Promise<void>;
  }
}
window.load = async (sources) => {
  for (const src of sources) {
    const img = new Image();
    img.src = src;
    await img.decode();
    pictures.push(img);
  }
};
window.loadPhoto = async (name, source) => {
  photos[name] = new Image();
  photos[name].src = source;
  await photos[name].decode();
};
window.draw = (shot, f, n) => {
  host.style.clipPath = '';
  shots[shot]!(f, n);
};

/** The drawn shots of the reel. Runs in a browser page; window.draw(shot, frame) renders one frame. */
import { inOut, mix, outQuint, smooth, smoother, span } from '../../src/animations/math';
import { composeTitle, glyphs } from '../../src/graphics/letterforms';
import { extentAt } from '../../src/graphics/ribbon/path';
import { RibbonRenderer, type Pose } from '../../src/graphics/ribbon/renderer';
import { PAPER } from '../../src/graphics/ribbon/rigs';
import { drawStudio08 } from '../../src/graphics/studio08';
import { LETTER, LINE } from '../../src/sections/home/title/metrics';

const W = 1600;
const H = 900;
const RAD = Math.PI / 180;
const PAPER_BG = '#f1efea';
const INK = '#0c0c0d';

document.body.innerHTML = `<canvas id="flat" width="${W}" height="${H}"></canvas><div id="metal"></div>`;
const flat = (document.getElementById('flat') as HTMLCanvasElement).getContext('2d')!;
const host = document.getElementById('metal')!;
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
const FIRST = { x: 568, y: 130, w: 64, h: 640 };

const shots: Record<string, (f: number, n: number) => void> = {
  /** a line; a second line beside it opens into the B; the camera closes in to where the macro begins */
  letter(f, n) {
    ground(PAPER_BG);
    const size = (FIRST.h * 1.045) / 4.777;
    const cy = FIRST.y + FIRST.h / 2 + (2.245 - 4.777 / 2) * size;
    const enter = smoother(span(f, 5, 18));
    const open = inOut(span(f, 12, 40));
    const push = inOut(span(f, 36, n - 1));
    const angle = mix(LINE + 0.5, LETTER, open) + mix(0, -36 * RAD - LETTER, push);
    const ext = extentAt(angle);
    // the macro starts here: 135 mm lens, 7 units away, looking at (-1.02, .92)
    const end = { size: (135 / 36) * (W / 7), x: 0, y: 0 };
    end.x = W / 2 + 1.02 * end.size;
    end.y = H / 2 + 0.92 * end.size;
    const s = Math.exp(mix(Math.log(size), Math.log(end.size), push));
    const k = s / size; // everything on the wall grows with the camera
    const from = { x: FIRST.x + FIRST.w + 19 - ext.min * size, y: cy };
    const p = (k - 1) / (end.size / size - 1);
    const x = mix(from.x, end.x, p);
    const y = mix(from.y, end.y, p);
    flat.fillStyle = INK;
    const lx = x + (FIRST.x - from.x) * k;
    const ly = y + (FIRST.y - from.y) * k;
    flat.fillRect(lx, ly, FIRST.w * k, FIRST.h * k);
    metal(enter > 0 ? { angle, twist: (1 - open) * 0.35 * enter, tilt: 0, x, y, size: s, distance: mix(17, 7, push), grow: Math.max(0.01, enter), shadow: smooth(span(f, 20, 40)) * (1 - 0.4 * push) } : null);
  },

  /** seven tubes become seven rings; the last ring lands where the lid of the jar will be */
  rings(f, n) {
    ground('#101013');
    metal(null);
    const out = outQuint(span(f, 0, 24));
    const into = inOut(span(f, 22, n - 1));
    const full = 1040;
    const lid = 394 / 0.188;
    const S = into > 0 ? mix(full, lid, into) : Math.exp(mix(Math.log(5200), Math.log(full), out));
    const at = into > 0 ? { x: mix(0.5, 0.712, into), y: mix(0.5, 0.316, into) } : { x: mix(0.2, 0.5, out), y: 0.5 };
    flat.setTransform(1, 0, 0, 1, W / 2 - at.x * S, H / 2 - at.y * S);
    drawStudio08(flat, S, mix(0.2, 0.9, f / (n - 1)));
  },

  /** the line of the comparison becomes the stem, the name opens, and closes into the first line again */
  name(f, n) {
    ground(PAPER_BG);
    const m = { x: 58, y: 132, w: W - 116, h: 636, s: 64, g: 19 };
    const land = inOut(span(f, 0, 15));
    const open = inOut(span(f, 9, 40)) * (1 - inOut(span(f, 74, n - 7)));
    const home = smoother(span(f, 78, n - 4));
    const size = (m.h * 1.045) / 4.777;
    const cy = m.y + m.h / 2 + (2.245 - 4.777 / 2) * size;
    const angle = mix(LINE + 0.4, LETTER, open) + Math.sin(f * 0.05) * 0.05 * open;
    const ext = extentAt(angle);
    const curve = (ext.max - ext.min) * size;
    const t = composeTitle(G, { ...m, curve, open, tall: false });
    const shift = mix(0, FIRST.x - m.x, home);
    const grow = smoother(span(f, 7, 16)) * (1 - smoother(span(f, n - 16, n - 5)));
    // closing: everything slides in behind the stem
    const reach = mix(W, FIRST.w, smoother(span(f, n - 18, n - 4)));
    flat.save();
    flat.beginPath();
    flat.rect(m.x + shift, 0, reach, H);
    flat.clip();
    flat.translate(shift, 0);
    flat.fillStyle = INK;
    if (f > 8) t.paths.slice(1).forEach((d) => flat.fill(new Path2D(d)));
    flat.restore();
    const line = { x: mix(447, m.x + shift, land), y: mix(0, m.y, land), w: mix(3, m.s, land), h: mix(H, m.h, land) };
    const y = mix(line.y, FIRST.y, home);
    flat.fillStyle = INK;
    flat.fillRect(line.x, y, line.w, mix(line.h, FIRST.h, home));
    host.style.clipPath = reach < W ? `inset(0 ${W - (m.x + shift + reach)}px 0 0)` : '';
    metal(grow > 0.01 ? { angle, twist: (1 - open) * 0.3, tilt: 0, x: m.x + shift + m.s + m.g - ext.min * size, y: cy, size, grow, shadow: smooth(open) } : null);
  },
};

declare global {
  interface Window {
    draw(shot: string, f: number, n: number): void;
  }
}
window.draw = (shot, f, n) => {
  host.style.clipPath = '';
  shots[shot]!(f, n);
};

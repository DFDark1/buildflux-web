/**
 * The BuildFlux letters.
 *
 * Every letter is drawn into a cell of any width and height with a constant stroke, so the name can
 * fill whatever space it is given. At its narrowest a letter is a plain vertical line: all nine
 * start from one and open to the right. The B is that line plus a curve, and the X repeats the
 * idea at the other end of the word with one straight stroke and one curved one.
 *
 * `glyphs` and `composeTitle` are stringified into the page (see TitleScript) so the opening is laid
 * out for the real viewport before the first paint. They may only use what is inside them.
 */

export interface Glyphs {
  I(w: number, h: number, s: number): string;
  L(w: number, h: number, s: number): string;
  F(w: number, h: number, s: number): string;
  U(w: number, h: number, s: number): string;
  D(w: number, h: number, s: number): string;
  X(w: number, h: number, s: number): string;
  /** the curve of the B, without its stem */
  curve(w: number, h: number, s: number): string;
}

export function glyphs(): Glyphs {
  const n = (v: number) => Math.round(v * 100) / 100;
  const path = (parts: (string | number)[]) => parts.map((p) => (typeof p === 'number' ? n(p) : p)).join(' ');
  const THIN = 0.93; // horizontals are lighter than stems, or they look heavier
  const open = (w: number, s: number) => {
    const t = Math.min(1, Math.max(0, (w - s) / (s * 1.6)));
    return t * t * (3 - 2 * t);
  };
  const bar = (w: number, h: number) => path(['M', 0, 0, 'H', w, 'V', h, 'H', 0, 'Z']);

  return {
    I: (_w, h, s) => bar(s, h),
    L: (w, h, s) => path(['M', 0, 0, 'H', s, 'V', h - s * THIN, 'H', Math.max(w, s), 'V', h, 'H', 0, 'Z']),
    F: (w, h, s) => {
      const t = s * THIN;
      const y = h * 0.45;
      return path([
        'M', 0, 0, 'H', Math.max(w, s), 'V', t, 'H', s, 'V', y, 'H', Math.max(w * 0.86, s), 'V', y + t, 'H', s, 'V', h, 'H', 0, 'Z',
      ]);
    },
    U: (w, h, s) => {
      const t = s * THIN;
      const R = Math.min(w / 2, h * 0.6) * open(w, s);
      const outer = ['M', 0, 0, 'H', w, 'V', h - R, 'A', R, R, 0, 0, 1, w - R, h, 'H', R, 'A', R, R, 0, 0, 1, 0, h - R, 'Z'];
      if (w <= 2 * s + 0.5) return path(outer);
      const rx = Math.max(R - s, 0);
      const ry = Math.max(R - t, 0);
      return path([
        'M', 0, 0, 'H', s, 'V', h - R, 'A', rx, ry, 0, 0, 0, s + rx, h - t, 'H', w - s - rx, 'A', rx, ry, 0, 0, 0, w - s, h - R,
        'V', 0, 'H', w, 'V', h - R, 'A', R, R, 0, 0, 1, w - R, h, 'H', R, 'A', R, R, 0, 0, 1, 0, h - R, 'Z',
      ]);
    },
    D: (w, h, s) => {
      const t = s * THIN;
      const R = Math.min(h / 2, w * 0.92) * open(w, s);
      const outer = ['M', 0, 0, 'H', w - R, 'A', R, R, 0, 0, 1, w, R, 'V', h - R, 'A', R, R, 0, 0, 1, w - R, h, 'H', 0, 'Z'];
      if (w <= 2 * s + 0.5) return path(outer);
      const rx = Math.max(R - s, 0);
      const ry = Math.max(R - t, 0);
      return path([
        ...outer, 'M', s, t, 'V', h - t, 'H', w - s - rx, 'A', rx, ry, 0, 0, 0, w - s, h - t - ry, 'V', t + ry,
        'A', rx, ry, 0, 0, 0, w - s - rx, t, 'Z',
      ]);
    },
    X: (w, h, s) => {
      if (w <= s + 0.5) return bar(w, h);
      let k = s;
      for (let i = 0; i < 3; i++) k = Math.min(w, (s * 0.95) / Math.sin(Math.atan2(h, w - k)));
      const c = h * 0.58; // how far the curve leaves its ends vertically
      return path([
        'M', 0, 0, 'H', k, 'L', w, h, 'H', w - k, 'Z',
        'M', w - k, 0, 'H', w, 'C', w, c, k, h - c, k, h, 'H', 0, 'C', 0, h - c, w - k, c, w - k, 0, 'Z',
      ]);
    },
    curve: (w, h, s) => {
      const t = s * THIN;
      const m = h * 0.485; // waist sits above the middle
      const a = (m + t / 2) / 2; // outer radii of the bowls
      const b = (h - m + t / 2) / 2;
      const wa = w * 0.93;
      const ra = Math.min(a, wa * 0.8);
      const rb = Math.min(b, w * 0.8);
      const nose = s * 0.98;
      // the bowls overlap in the waist; nonzero fill joins them
      return path([
        'M', 0, 0, 'H', wa - ra, 'A', ra, a, 0, 0, 1, wa - ra, 2 * a, 'H', nose, 'V', 2 * a - t, 'H', wa - ra,
        'A', Math.max(ra - s, 0.1), a - t, 0, 0, 0, wa - ra, t, 'H', 0, 'Z',
        'M', nose, h - 2 * b, 'H', w - rb, 'A', rb, b, 0, 0, 1, w - rb, h, 'H', 0, 'V', h - t, 'H', w - rb,
        'A', Math.max(rb - s, 0.1), b - t, 0, 0, 0, w - rb, h - 2 * b + t, 'H', nose, 'Z',
      ]);
    },
  };
}

export interface TitleInput {
  /** box the name fills */
  x: number;
  y: number;
  w: number;
  h: number;
  /** stem weight and the gap between letters */
  s: number;
  g: number;
  /** width of the cell the product stands in */
  curve: number;
  /** portrait composition: the B beside two short rows, FLUX underneath */
  tall: boolean;
  /** 0: every letter is a line, 1: open */
  open: number;
  /** relative widths of U L D F L U X; the I is always a stem */
  give?: ArrayLike<number>;
  /** share of the height given to the first row */
  split?: number;
  /** height of the bottom row in the portrait composition */
  low?: number;
  /** left edge forced on the type, when something pushes it aside */
  push?: number;
}

export interface TitleLayout {
  /** stem, U, I, L, D, F, L, U, X */
  paths: string[];
  /** where the product goes */
  slot: { x: number; y: number; w: number; h: number };
  /** cells of the lettered part in reading order: U I L D F L U X */
  cells: { x: number; y: number; w: number; h: number }[];
}

export function composeTitle(G: Glyphs, o: TitleInput): TitleLayout {
  const { x, y, w, h, s, g } = o;
  const give = o.give ?? [1, 1, 1, 1, 1, 1, 1];
  const base = [1, 0.9, 1.04, 0.94, 0.9, 1, 1.1];
  const share = base.map((b, i) => b * give[i]!);
  const paths: string[] = [];
  const cells: TitleLayout['cells'] = [];
  const at = (px: number, py: number, d: string) =>
    // paths are written in absolute coordinates by moving every pair, which keeps the DOM flat
    d.replace(/([MLHVAC])([^MLHVACZ]*)/g, (_m, c: string, a: string) => {
      const v = a.trim().split(/\s+/).map(Number);
      const r = (k: number) => Math.round(k * 100) / 100;
      if (c === 'H') return `H${r(v[0]! + px)}`;
      if (c === 'V') return `V${r(v[0]! + py)}`;
      if (c === 'A') return `A${v[0]} ${v[1]} 0 ${v[3]} ${v[4]} ${r(v[5]! + px)} ${r(v[6]! + py)}`;
      return c + v.map((k, i) => r(k + (i % 2 ? py : px))).join(' ');
    });

  /** a row of cells sharing one width; `n` letters, `from`: their place in `share`, -1 for the I */
  const row = (letters: string, from: number[], rx: number, ry: number, rw: number, rh: number) => {
    const fixed = letters.split('').filter((c) => c === 'I').length;
    const free = rw - g * (letters.length - 1) - fixed * s;
    const total = from.reduce((a, i) => a + (i < 0 ? 0 : share[i]!), 0);
    let cx = rx;
    letters.split('').forEach((c, i) => {
      const k = from[i]!;
      const full = k < 0 ? s : Math.max(s, (free * share[k]!) / total);
      const cw = s + (full - s) * o.open;
      paths.push(at(cx, ry, G[c as 'U'](cw, rh, s)));
      cells.push({ x: cx, y: ry, w: cw, h: rh });
      cx += cw + g;
    });
  };

  const slot = { x: x + s + g, y, w: o.curve, h };
  if (o.tall) {
    const low = o.low ?? h * 0.27;
    const high = h - low - g;
    slot.h = high;
    paths.push(at(x, y, G.I(s, high, s)));
    const tx = Math.max(slot.x + slot.w + g, o.push ?? 0);
    const tw = x + w - tx;
    const a = (high - g) * (o.split ?? 0.5);
    row('UI', [0, -1], tx, y, tw, a);
    row('LD', [1, 2], tx, y + a + g, tw, high - g - a);
    row('FLUX', [3, 4, 5, 6], Math.max(x, o.push ?? 0), y + high + g, w - Math.max(0, (o.push ?? 0) - x), low);
  } else {
    paths.push(at(x, y, G.I(s, h, s)));
    const tx = Math.max(slot.x + slot.w + g, o.push ?? 0);
    const tw = x + w - tx;
    const a = (h - g) * (o.split ?? 0.5);
    row('UILD', [0, -1, 1, 2], tx, y, tw, a);
    row('FLUX', [3, 4, 5, 6], tx, y + a + g, tw, h - g - a);
  }
  return { paths, slot, cells };
}

export interface LineInput {
  w: number;
  h: number;
  s: number;
  g: number;
  /** 0: the curve of the B is a line, 1: open */
  open: number;
  /** relative widths of curve U L D F L U X */
  give?: ArrayLike<number>;
}

/** The whole name on one line, exactly as wide as asked. The first cell after the stem is the curve. */
export function composeLine(G: Glyphs, o: LineInput): { d: string; x: number; w: number; curve?: boolean }[] {
  const base = [0.8, 1, 0.84, 1.04, 0.88, 0.84, 1, 1.1];
  const slit = o.g * 0.62;
  const share = base.map((b, i) => b * (o.give?.[i] ?? 1));
  const letters: ['I' | 'U' | 'L' | 'D' | 'F' | 'X' | 'curve', number][] = [
    ['I', -1], ['curve', 0], ['U', 1], ['I', -1], ['L', 2], ['D', 3], ['F', 4], ['L', 5], ['U', 6], ['X', 7],
  ];
  const free = o.w - 2 * o.s - slit - o.g * (letters.length - 2);
  // what the curve does not need yet, the other letters have
  const curve = o.s + (Math.max(o.s, (free * share[0]!) / share.reduce((a, b) => a + b, 0)) - o.s) * o.open;
  const rest = share.slice(1).reduce((a, b) => a + b, 0);
  let x = 0;
  return letters.map(([c, k], i) => {
    const w = k < 0 ? o.s : k === 0 ? curve : ((free - curve) * share[k]!) / rest;
    const cell = { d: c === 'curve' && w < o.s * 1.7 ? G.I(w, o.h, w) : G[c](w, o.h, o.s), x, w, curve: k === 0 };
    x += w + (i === 0 ? slit : o.g);
    return cell;
  });
}

export interface LogoLetter {
  d: string;
  x: number;
  /** the curve of the B, which may be coloured or animated on its own */
  curve?: boolean;
}

/** The name on one line, for everything smaller than the opening. Height 100. */
export function logo({ s = 17, width = 70, gap = 9, slit = 5.5 } = {}): { letters: LogoLetter[]; w: number; h: number } {
  const G = glyphs();
  const h = 100;
  const letters: LogoLetter[] = [];
  let x = 0;
  const put = (d: string, w: number, after = gap, curve = false) => {
    letters.push({ d, x, curve });
    x += w + after;
  };
  put(G.I(s, h, s), s, slit);
  put(G.curve(width * 0.78, h, s), width * 0.78, gap * 0.9, true);
  put(G.U(width, h, s), width);
  put(G.I(s, h, s), s);
  put(G.L(width * 0.76, h, s), width * 0.76, gap * 0.62);
  put(G.D(width * 1.02, h, s), width * 1.02);
  put(G.F(width * 0.76, h, s), width * 0.76, gap * 0.5);
  put(G.L(width * 0.76, h, s), width * 0.76, gap * 0.62);
  put(G.U(width, h, s), width, gap * 0.45);
  put(G.X(width * 1.08, h, s), width * 1.08, 0);
  return { letters, w: x, h };
}

/** Symbol: a line, and the same line set in motion. Fits a 100 high box. */
export function symbol({ s = 25, width = 60, slit = 8.5 } = {}): { stem: string; curve: string; at: number; w: number; h: number } {
  const G = glyphs();
  return { stem: G.I(s, 100, s), curve: G.curve(width, 100, s), at: s + slit, w: s + slit + width, h: 100 };
}

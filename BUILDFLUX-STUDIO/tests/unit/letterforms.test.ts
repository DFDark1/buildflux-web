import { describe, expect, it } from 'vitest';
import { composeLine, composeTitle, glyphs, logo, symbol } from '@/graphics/letterforms';

const G = glyphs();
const box = { x: 36, y: 70, w: 1368, h: 600, s: 60, g: 18, curve: 340 };
const right = (cells: { x: number; w: number }[]) => Math.max(...cells.map((c) => c.x + c.w));

describe('the name in two rows', () => {
  it('fills its box exactly, whatever the letters give each other', () => {
    for (const give of [undefined, [2, 1, 1, 1, 1, 1, 1], [1, 1, 1.7, 0.6, 1, 2, 1]]) {
      const t = composeTitle(G, { ...box, tall: false, open: 1, give });
      expect(right(t.cells.slice(0, 4))).toBeCloseTo(box.x + box.w, 6);
      expect(right(t.cells.slice(4))).toBeCloseTo(box.x + box.w, 6);
    }
  });
  it('closes into lines as wide as the stem', () => {
    const t = composeTitle(G, { ...box, tall: false, open: 0 });
    expect(t.cells.every((c) => Math.abs(c.w - box.s) < 1e-9)).toBe(true);
  });
  it('never lets a letter get narrower than its stroke, even when pushed off the page', () => {
    const t = composeTitle(G, { ...box, tall: false, open: 1, push: 1390 });
    expect(Math.min(...t.cells.map((c) => c.w))).toBeGreaterThanOrEqual(box.s);
    expect(t.cells[0]!.x).toBe(1390);
  });
  it('makes room for the product, not over it', () => {
    for (const curve of [130, 260, 420]) {
      const t = composeTitle(G, { ...box, curve, tall: false, open: 1 });
      expect(Math.min(...t.cells.map((c) => c.x))).toBeGreaterThanOrEqual(t.slot.x + t.slot.w);
    }
  });
  it('draws nine valid paths in both compositions', () => {
    for (const tall of [false, true]) {
      const t = composeTitle(G, { ...box, w: tall ? 358 : 1368, curve: tall ? 180 : 340, s: tall ? 22 : 60, tall, open: 1 });
      expect(t.paths).toHaveLength(9);
      for (const d of t.paths) {
        expect(d).toMatch(/^M[-\d. HVACLMZ]+Z$/);
        expect(d).not.toMatch(/NaN|Infinity|undefined/);
      }
    }
  });
});

describe('the name on one line', () => {
  it('is always exactly as wide as asked', () => {
    for (const open of [0, 0.4, 1]) {
      const cells = composeLine(G, { w: 1200, h: 300, s: 26, g: 11, open, give: [1, 1.9, 1, 1, 1, 1, 0.8, 1] });
      expect(cells).toHaveLength(10);
      expect(right(cells)).toBeCloseTo(1200, 6);
    }
  });
  it('starts with the curve of the B as a line', () => {
    const cells = composeLine(G, { w: 1200, h: 300, s: 26, g: 11, open: 0 });
    expect(cells[1]).toMatchObject({ w: 26, curve: true });
  });
});

it('keeps the parts of the small logo apart', () => {
  const l = logo({ s: 19, width: 72, gap: 9.5, slit: 6.5 });
  expect(l.letters.filter((x) => x.curve)).toHaveLength(1);
  // at 21 px the slit is still more than one pixel
  expect((6.5 / 100) * 21).toBeGreaterThan(1);
  expect(symbol().at).toBeGreaterThan(25);
});

it('can be stringified into the page: nothing refers to the module around it', () => {
  const source = `(${composeTitle.toString()})((${glyphs.toString()})(), ${JSON.stringify({ ...box, tall: false, open: 1 })})`;
  // a fresh scope, like the inline script
  const again = new Function(`return ${source}`)() as ReturnType<typeof composeTitle>;
  expect(again.paths).toEqual(composeTitle(G, { ...box, tall: false, open: 1 }).paths);
});

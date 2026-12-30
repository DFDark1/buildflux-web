import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { Keys } from '@/graphics/k75/keys';
import { Product } from '@/graphics/k75/product';
import scene from '@/graphics/k75/scene.json';

const PROJECT = '../VANTA-K75/web-test';
const hash = (f: string) => createHash('sha256').update(readFileSync(f)).digest('hex');

describe('the approved keyboard', () => {
  // the project folder is in the same repository, but the site does not need it to run
  it.skipIf(!existsSync(PROJECT)).each([
    ['src/timeline.js', 'src/graphics/k75/timeline.js'],
    ['src/shaders.js', 'src/graphics/k75/shaders.js'],
    ['src/scene.json', 'src/graphics/k75/scene.json'],
    ['public/k75.glb', 'public/projects/vanta/live/k75.glb'],
    ['public/ltc.bin', 'public/projects/vanta/live/ltc.bin'],
  ])('%s is used unchanged', (original, copy) => expect(hash(copy)).toBe(hash(`${PROJECT}/${original}`)));

  // there the switches appeared half a second after the keycaps had left: they waited for the first layer to move
  it.skipIf(!existsSync(PROJECT))('src/product.js differs in the one line that was wrong', () => {
    const [wrong, right] = ['open > 0.01 || shown > 0;', 'open > 0.01 || shown > 0 || time.cap.some((mm) => mm > 0); // the keycaps leave before any layer does'];
    const original = readFileSync(`${PROJECT}/src/product.js`, 'utf8');
    expect(original.split(wrong)).toHaveLength(2);
    expect(readFileSync('src/graphics/k75/product.js', 'utf8')).toBe(original.replace(wrong, right));
  });
});

/** The real model, moved along its film without drawing it. */
describe('the keyboard comes apart', () => {
  let k75: Product;
  beforeAll(async () => {
    vi.stubGlobal('fetch', async (file: string) => new Response(readFileSync(file)));
    k75 = await new Product(scene, 'public/projects/vanta/live/').load();
    vi.unstubAllGlobals();
  });

  it('never shows an empty place below a keycap that is in the air', () => {
    const empty: string[] = [];
    // sixty pictures a second, opening and closing
    for (let t = scene.open - 0.5; t < 27; t += 1 / 60) {
      k75.set(t);
      const highest = Math.max(...k75.time.cap);
      if (highest > 0.001 && !(k75.switch.visible && k75.inside.visible)) empty.push(`${t.toFixed(2)} s: a cap is ${highest.toFixed(1)} mm up`);
    }
    expect(empty).toEqual([]);
  });

  it('draws nothing inside while it is closed', () => {
    for (const t of [6.75, 17.2, 30]) {
      k75.set(t);
      expect([t, k75.switch.visible, k75.inside.visible]).toEqual([t, false, false]);
    }
  });
});

describe('which key is where', () => {
  const keys = new Keys(scene.keys);
  const name = (i: number | undefined) => (i === undefined ? undefined : scene.keys[i]!.id);

  it('knows the wide keys', () => {
    const units = Object.fromEntries(scene.keys.map((k, i) => [k.id, Math.round(((2 * keys.half[i]!) / 19.05) * 100) / 100]));
    expect(units).toMatchObject({ Esc: 1, Backspace: 2, Tab: 1.5, CapsLock: 1.75, Enter: 2.25, LShift: 2.25, RShift: 1.75, LCtrl: 1.25, Space: 6.25, K: 1 });
  });
  it('finds every key at its centre and near its edges', () => {
    scene.keys.forEach((k, i) => {
      for (const s of [-0.95, 0, 0.95]) expect(name(keys.at(k.x + s * keys.half[i]!, k.u + s * 9))).toBe(k.id);
    });
  });
  it('finds nothing beside the field, between the groups of the top row and at the status bars', () => {
    const f4 = scene.keys.find((k) => k.id === 'F4')!;
    const up = scene.keys.find((k) => k.id === 'Up')!;
    expect(keys.at(-170, 0)).toBeUndefined();
    expect(keys.at(f4.x + 12, f4.u)).toBeUndefined();
    expect(keys.at(up.x + 19.05, up.u)).toBeUndefined();
  });
  it('follows the keyboard of the visitor', () => {
    const typed = (code: string) => name(keys.typed(code));
    expect(['KeyK', 'Digit5', 'F5', 'Space', 'ArrowUp', 'Semicolon', 'ShiftRight'].map(typed)).toEqual(['K', '5', 'F5', 'Space', 'Up', 'Semicolon', 'RShift']);
    expect(typed('F13')).toBeUndefined();
    expect(typed('NumLock')).toBeUndefined();
  });
});

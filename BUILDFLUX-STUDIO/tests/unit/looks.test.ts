import { describe, expect, it } from 'vitest';
import { FIRST, VERSIONS, choiceOf, lookOf, parts } from '@/graphics/k75/looks';
import scene from '@/graphics/k75/scene.json';
import { NARROW_FIGURE, TURN, apartView, figureView, turnedView } from '@/graphics/k75/views';
import { moments } from '@/content/vanta';

const all = parts.body.flatMap((b) => parts.keys.flatMap((k) => parts.accents.map((a) => ({ body: b.id, keys: k.id, accents: a.id }))));
const own = (way: number) => Object.values(scene.ways as unknown as Record<string, number[][]>).flatMap((c) => c[way]!);

describe('a keyboard of one’s own', () => {
  it('has as many versions as the page says, all with a name of their own', () => {
    expect(all.length).toBe(VERSIONS);
    expect(new Set(all.map((c) => lookOf(c).id)).size).toBe(VERSIONS);
  });
  it('the three finishes of the product have exactly the colours of the project', () => {
    expect(lookOf(FIRST).colours).toEqual(own(0));
    expect(lookOf({ body: 'silver', keys: 'white', accents: 'orange' }).colours).toEqual(own(1));
    expect(lookOf({ body: 'navy', keys: 'cobalt', accents: 'orange' }).colours).toEqual(own(2));
  });
  it('every version paints all nine materials, with colours a surface can have', () => {
    for (const c of all) {
      const { colours, dim } = lookOf(c);
      expect(colours.length).toBe(27);
      expect(colours.every((v) => v >= 0 && v <= 0.95)).toBe(true);
      expect(dim).toBeLessThanOrEqual(0.5);
    }
  });
  it('comes back from an address, and nonsense in an address does no harm', () => {
    for (const c of all) expect(choiceOf(lookOf(c).id)).toEqual(c);
    for (const id of [null, '', 'nonsense', 'navy-<script>-lime', '---']) expect(Object.keys(choiceOf(id))).toEqual(Object.keys(parts));
    expect(choiceOf('navy-<script>-lime')).toEqual({ body: 'navy', keys: 'charcoal', accents: 'lime' });
  });
});

describe('the eye that goes round it', () => {
  it('begins where the still picture was taken, so nothing jumps', () => {
    for (const narrow of [false, true]) {
      const [a, b] = [turnedView(TURN.az, TURN.el, narrow), figureView('colours', narrow, moments.colours.from)];
      for (const key of ['az', 'el', 'lift', 'dist'] as const) expect(Math.abs((a[key] ?? 0) - (b[key] ?? 0))).toBeLessThan(0.004);
    }
    expect(NARROW_FIGURE).toBe(700);
  });
  it('ends at the moment where everything floats', () => {
    expect(apartView(TURN.az, TURN.el, 0, false).t).toBe(moments.colours.from);
    expect(apartView(TURN.az, TURN.el, 1, false).t).toBe(moments.inside.to);
  });
});

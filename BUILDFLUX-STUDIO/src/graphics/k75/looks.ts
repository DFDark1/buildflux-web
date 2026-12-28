/**
 * Colours for a keyboard of one's own: what can be chosen, and how a choice becomes the numbers the
 * model is painted with. The three finishes of the product come from the project (scene.json). The
 * others were made for this site.
 *
 * The model knows three colourways and nine painted materials: keys, darker keys, accent keys, the
 * letters on both, and four kinds of aluminium. A new look is written into a colourway that is not on
 * screen, and then the keyboard changes to it in its own way, as a wave.
 */
import scene from './scene.json';

type Rgb = readonly [number, number, number];
export interface Option {
  id: string;
  name: string;
  /** what the button shows */
  swatch: string;
  /** colours of the materials, in linear light */
  paint: Partial<Record<Material, Rgb>>;
  /** light surfaces need less light: how many stops less */
  dim?: number;
}
const MATERIALS = ['alpha', 'mod', 'accent', 'legend', 'accent_legend', 'upper', 'lower', 'cut', 'engraved'] as const;
type Material = (typeof MATERIALS)[number];

const linear = (hex: string): Rgb => {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return [c[0]!, c[1]!, c[2]!];
};
const own = (way: number, ...of: Material[]) => Object.fromEntries(of.map((m) => [m, (scene.ways as unknown as Record<Material, Rgb[]>)[m][way]!])) as Partial<Record<Material, Rgb>>;
const keys = (alpha: string, mod: string, legend: 'light' | 'dark') => ({ alpha: linear(alpha), mod: linear(mod), ...own(legend === 'light' ? 0 : 1, 'legend') });
const metal = (upper: Rgb, bright: number, letters: 'light' | 'dark'): Partial<Record<Material, Rgb>> => ({
  upper,
  lower: upper.map((v) => v * 0.93) as unknown as Rgb,
  // where the aluminium is cut after the colour went on, it shines
  cut: upper.map((v) => Math.min(0.86, v * bright)) as unknown as Rgb,
  ...own(letters === 'light' ? 0 : 1, 'engraved'),
});

export const parts = {
  body: [
    { id: 'graphite', name: 'Graphite', swatch: '#3a3a3d', paint: own(0, 'upper', 'lower', 'cut', 'engraved') },
    { id: 'silver', name: 'Silver', swatch: '#c9c9c7', paint: own(1, 'upper', 'lower', 'cut', 'engraved'), dim: 0.2 },
    { id: 'navy', name: 'Navy', swatch: '#27314f', paint: own(2, 'upper', 'lower', 'cut', 'engraved') },
    { id: 'champagne', name: 'Champagne', swatch: '#c2a585', paint: metal([0.56, 0.42, 0.28], 1.4, 'dark'), dim: 0.15 },
    { id: 'moss', name: 'Moss', swatch: '#3f4a3a', paint: metal([0.045, 0.062, 0.038], 3, 'light') },
  ],
  keys: [
    { id: 'charcoal', name: 'Charcoal', swatch: '#29292d', paint: own(0, 'alpha', 'mod', 'legend') },
    { id: 'white', name: 'White', swatch: '#d2cdc4', paint: own(1, 'alpha', 'mod', 'legend'), dim: 0.3 },
    { id: 'cobalt', name: 'Cobalt', swatch: '#1f3f90', paint: own(2, 'alpha', 'mod', 'legend') },
    { id: 'sand', name: 'Sand', swatch: '#c3ac86', paint: keys('#c3ac86', '#8f7654', 'dark'), dim: 0.18 },
    { id: 'sage', name: 'Sage', swatch: '#7f8f76', paint: keys('#7f8f76', '#4a5845', 'light'), dim: 0.05 },
    { id: 'plum', name: 'Plum', swatch: '#5b3552', paint: keys('#5b3552', '#2f1a2b', 'light') },
  ],
  accents: [
    { id: 'orange', name: 'Orange', swatch: '#f35120', paint: own(0, 'accent', 'accent_legend') },
    { id: 'yellow', name: 'Yellow', swatch: '#f0b323', paint: { accent: linear('#f0b323'), ...own(0, 'accent_legend') } },
    { id: 'lime', name: 'Lime', swatch: '#b9e43c', paint: { accent: linear('#b9e43c'), ...own(0, 'accent_legend') } },
    { id: 'sky', name: 'Sky', swatch: '#7db7ea', paint: { accent: linear('#7db7ea'), ...own(0, 'accent_legend') } },
    { id: 'red', name: 'Red', swatch: '#c8102e', paint: { accent: linear('#c8102e'), accent_legend: own(0, 'legend').legend! } },
    { id: 'plain', name: 'None', swatch: 'transparent', paint: {} },
  ],
} as const satisfies Record<string, readonly Option[]>;

export type Part = keyof typeof parts;
export type Choice = Record<Part, string>;
export const FIRST: Choice = { body: 'graphite', keys: 'charcoal', accents: 'orange' };
/** how many different keyboards that makes */
export const VERSIONS = parts.body.length * parts.keys.length * parts.accents.length;

export const optionOf = (part: Part, id: string): Option => (parts[part] as readonly Option[]).find((o) => o.id === id) ?? parts[part][0]!;

/** A keyboard that can be painted: the colours of the nine materials one after the other. */
export interface Look {
  id: string;
  colours: number[];
  dim: number;
}
export function lookOf(choice: Choice): Look {
  const [body, caps, accents] = [optionOf('body', choice.body), optionOf('keys', choice.keys), optionOf('accents', choice.accents)];
  const paint = { ...body.paint, ...caps.paint, ...accents.paint } as Record<Material, Rgb>;
  // without accents those keys are like the darker ones
  if (accents.id === 'plain') [paint.accent, paint.accent_legend] = [paint.mod, paint.legend];
  return { id: [body.id, caps.id, accents.id].join('-'), colours: MATERIALS.flatMap((m) => [...paint[m]]), dim: (body.dim ?? 0) + (caps.dim ?? 0) };
}
/** From the end of an address, "navy-sand-lime", back to a choice. Unknown words are ignored. */
export function choiceOf(id: string | null): Choice {
  const words = (id ?? '').split('-');
  return Object.fromEntries((Object.keys(parts) as Part[]).map((part, i) => [part, optionOf(part, words[i] ?? '').id])) as Choice;
}

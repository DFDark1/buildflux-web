/** Light rigs. The card positions are those of the MARGIN Blender scene; only room and wall differ. */
import { CARDS } from './shaders';

type V3 = readonly [number, number, number];

interface Card {
  at: V3;
  /** half width, half height */
  half: readonly [number, number];
  /** radiance, linear */
  light: V3;
  /** wall and floor face the viewer / up instead of the object */
  facing?: V3;
}

export interface Rig {
  cards: readonly Card[];
  world: V3;
  exposure: number;
  /** tubes two and three: 0 steel, 1 brass */
  warm: number;
  key: V3;
  /** distance of the wall behind the object */
  wall: number;
  shadow: { color: V3; alpha: number; blur: number };
}

const times = (c: V3, k: number): V3 => [c[0] * k, c[1] * k, c[2] * k];

/** Warm white cyclorama. The studio's own room. */
export const PAPER: Rig = {
  cards: [
    { at: [0, 0, -6], half: [9, 9], light: times([0.9, 0.885, 0.85], 0.86), facing: [0, 0, 1] },
    { at: [0, -8, 3], half: [8, 4], light: times([0.8, 0.785, 0.75], 0.5), facing: [0, 1, 0] },
    { at: [0, 6.4, 1.6], half: [4, 1.7], light: times([1, 0.965, 0.91], 6.5) },
    { at: [-5.8, 0.4, 2.2], half: [1.6, 4], light: times([1, 0.965, 0.91], 6.5) },
    { at: [5.4, 0, 3.4], half: [0.3, 4], light: times([0.86, 0.92, 1], 4) },
    { at: [-3.4, 4.6, 8.4], half: [1.8, 1.3], light: times([1, 0.965, 0.91], 6.5) },
    { at: [0, 0, 30], half: [0.01, 0.01], light: [0, 0, 0] },
  ],
  world: [0.02, 0.019, 0.021],
  exposure: 1,
  warm: 1,
  key: [-4.2, 6.6, 9],
  wall: -1.5,
  shadow: { color: [0.2, 0.17, 0.14], alpha: 0.15, blur: 1.15 },
};

/** The same lights with the walls painted black, for the dark part of the process. */
export const NIGHT: Rig = {
  ...PAPER,
  cards: PAPER.cards.map((c, i) => (i < 2 ? { ...c, light: [0.012, 0.012, 0.013] as V3 } : c)),
  world: [0.006, 0.006, 0.007],
  shadow: { color: [0, 0, 0], alpha: 0, blur: 1 },
};

/** Version 02 of the FORM / 03 campaign: cobalt wall, hard key from the left, brass lanes. */
export const COBALT: Rig = {
  cards: [
    { at: [0, 0, -1.75], half: [22, 11], light: [0.012, 0.03, 0.84], facing: [0, 0, 1] },
    { at: [0, -9, 5], half: [22, 7], light: [0.006, 0.016, 0.42], facing: [0, 1, 0] },
    { at: [0, 6.2, 1.6], half: [3.75, 1.7], light: times([1, 0.97, 0.93], 3.74) },
    { at: [-5.6, 0.4, 2.2], half: [1.7, 3.75], light: times([1, 0.9, 0.78], 7) },
    { at: [5.4, 0, 3.4], half: [0.25, 3.75], light: times([0.86, 0.92, 1], 6.8) },
    { at: [-3.4, 4.6, 8.4], half: [1.8, 1.3], light: times([1, 0.95, 0.88], 5.1) },
    { at: [0, 0, 30], half: [0.01, 0.01], light: [0, 0, 0] },
  ],
  world: [0.0056, 0.0091, 0.042],
  exposure: 1,
  warm: 1,
  key: [-6, 5.2, 6.6],
  wall: -1.75,
  shadow: { color: [0, 0.01, 0.42], alpha: 0.94, blur: 0.28 },
};

/** Version 01 of the same campaign: soft cool key from the front, all steel. */
export const DRAFT: Rig = {
  ...COBALT,
  cards: [
    { at: [0, 0, -1.75], half: [22, 11], light: [0.014, 0.036, 0.78], facing: [0, 0, 1] },
    { at: [0, -9, 5], half: [22, 7], light: [0.006, 0.016, 0.42], facing: [0, 1, 0] },
    { at: [0, 6.2, 1.6], half: [3.75, 1.7], light: times([0.8, 0.89, 1], 4.1) },
    { at: [-5.6, 0.4, 2.2], half: [1.7, 3.75], light: times([0.74, 0.86, 1], 3.74) },
    { at: [5.4, 0, 3.4], half: [0.25, 3.75], light: times([0.74, 0.86, 1], 9.3) },
    { at: [-3.4, 4.6, 8.4], half: [1.8, 1.3], light: times([0.8, 0.9, 1], 4.1) },
    { at: [0, 0, 30], half: [0.01, 0.01], light: [0, 0, 0] },
  ],
  world: [0.0152, 0.0247, 0.114],
  warm: 0,
  key: [-1.7, 5.6, 8.6],
  shadow: { color: [0, 0.02, 0.5], alpha: 0.62, blur: 1.5 },
};

export interface RigUniforms {
  c: Float32Array;
  x: Float32Array;
  y: Float32Array;
  h: Float32Array;
  l: Float32Array;
}

const unit = (v: number[]) => {
  const k = Math.hypot(v[0]!, v[1]!, v[2]!) || 1;
  return [v[0]! / k, v[1]! / k, v[2]! / k];
};
const cross = (a: number[], b: number[]) => [
  a[1]! * b[2]! - a[2]! * b[1]!,
  a[2]! * b[0]! - a[0]! * b[2]!,
  a[0]! * b[1]! - a[1]! * b[0]!,
];

/** Pack a rig for the shader. Card axes come from its facing, or from looking at the origin. */
export function packRig(rig: Rig, out?: RigUniforms): RigUniforms {
  const u = out ?? {
    c: new Float32Array(CARDS * 3),
    x: new Float32Array(CARDS * 3),
    y: new Float32Array(CARDS * 3),
    h: new Float32Array(CARDS * 2),
    l: new Float32Array(CARDS * 3),
  };
  rig.cards.forEach((card, i) => {
    const n = unit(card.facing ? [...card.facing] : [-card.at[0], -card.at[1], -card.at[2]]);
    const up = Math.abs(n[1]!) > 0.95 ? [0, 0, -1] : [0, 1, 0];
    const x = unit(cross(up, n));
    const y = cross(n, x);
    u.c.set(card.at, i * 3);
    u.x.set(x, i * 3);
    u.y.set(y, i * 3);
    u.h.set(card.half, i * 2);
    u.l.set(card.light, i * 3);
  });
  return u;
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const mix3 = (a: V3, b: V3, t: number): V3 => [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];

/** Move from one studio to another. Both rigs share the same card order, so lights travel. */
export function mixRig(a: Rig, b: Rig, t: number): Rig {
  if (t <= 0) return a;
  if (t >= 1) return b;
  return {
    cards: a.cards.map((c, i) => {
      const d = b.cards[i]!;
      return {
        at: mix3(c.at, d.at, t),
        half: [mix(c.half[0], d.half[0], t), mix(c.half[1], d.half[1], t)] as const,
        light: mix3(c.light, d.light, t),
        ...(c.facing && { facing: c.facing }),
      };
    }),
    world: mix3(a.world, b.world, t),
    exposure: mix(a.exposure, b.exposure, t),
    warm: mix(a.warm, b.warm, t),
    key: mix3(a.key, b.key, t),
    wall: mix(a.wall, b.wall, t),
    shadow: {
      color: mix3(a.shadow.color, b.shadow.color, t),
      alpha: mix(a.shadow.alpha, b.shadow.alpha, t),
      blur: mix(a.shadow.blur, b.shadow.blur, t),
    },
  };
}

import { describe, expect, it } from 'vitest';
import { LANES, extentAt, lanePoint, ribbonPath } from '@/graphics/ribbon/path';
import { projectPoint } from '@/graphics/ribbon/renderer';
import { COBALT, NIGHT, PAPER, mixRig, packRig } from '@/graphics/ribbon/rigs';

/** Points computed by MARGIN/creative/blender/ribbon.py: tube, share of length, x, y, z (y up) */
const BLENDER: [number, number, number, number, number][] = [
  [0, 0, -0.7454, 0.9629, 0.6886], [0, 0.5, -0.3526, -0.2672, 0.541], [0, 0.71, 1.4596, -1.6112, -0.598], [0, 1, -1.0104, -1.1967, 0.8596],
  [2, 0.16, 0.2476, 1.8575, 0.015], [2, 0.5, -0.4731, -0.4603, 0.554], [3, 0, -1.08, 0.98, 0.62], [3, 0.35, 0.0905, 0.4993, -0.0119],
  [3, 1, -1.3, -1.36, 0.94], [6, 0.16, 0.1985, 2.1332, -0.3449], [6, 0.5, -0.7142, -0.8465, 0.58], [6, 1, -1.5896, -1.5233, 1.0204],
];

describe('the sculpture', () => {
  it.each(BLENDER)('tube %i at %f is where Blender puts it', (lane, u, x, y, z) => {
    const p = lanePoint({ lane, u });
    // a tube is 0.112 units thick
    expect(Math.hypot(p[0] - x, p[1] - y, p[2] - z)).toBeLessThan(0.012);
  });
  it('has unit vectors across the lanes', () => {
    const { side } = ribbonPath();
    for (let i = 0; i < side.length; i += 3) expect(Math.hypot(side[i]!, side[i + 1]!, side[i + 2]!)).toBeCloseTo(1, 5);
  });
  it('reports an extent that contains every tube', () => {
    for (const a of [-0.33, 0.24, 1.13, 2.6, 4]) {
      const e = extentAt(a);
      for (let lane = 0; lane < LANES; lane++)
        for (let u = 0; u <= 1; u += 0.05) {
          const p = lanePoint({ lane, u });
          const x = p[0] * Math.cos(a) + p[2] * Math.sin(a);
          expect(x).toBeGreaterThan(e.min - 0.03);
          expect(x).toBeLessThan(e.max + 0.03);
        }
    }
  });
});

describe('a pinned comment', () => {
  const pose = { angle: -0.33, twist: 0, tilt: 0, x: 500, y: 400, size: 100 };
  it('comes back to the same place after a full turn', () => {
    const a = projectPoint({ lane: 2, u: 0.5 }, pose);
    const b = projectPoint({ lane: 2, u: 0.5 }, { ...pose, angle: pose.angle + Math.PI * 2 });
    expect(b.x).toBeCloseTo(a.x, 6);
    expect(b.y).toBeCloseTo(a.y, 6);
  });
  it('knows when it has gone round the back', () => {
    expect(projectPoint({ lane: 2, u: 0.5 }, pose).z).toBeGreaterThan(0);
    expect(projectPoint({ lane: 2, u: 0.5 }, { ...pose, angle: pose.angle + Math.PI }).z).toBeLessThan(0);
  });
});

describe('light', () => {
  it('moves from one studio to the next without jumps', () => {
    expect(mixRig(PAPER, COBALT, 0)).toBe(PAPER);
    expect(mixRig(PAPER, COBALT, 1)).toBe(COBALT);
    const half = mixRig(PAPER, COBALT, 0.5);
    half.cards.forEach((c, i) => {
      const lo = Math.min(PAPER.cards[i]!.light[0], COBALT.cards[i]!.light[0]);
      const hi = Math.max(PAPER.cards[i]!.light[0], COBALT.cards[i]!.light[0]);
      expect(c.light[0]).toBeGreaterThanOrEqual(lo);
      expect(c.light[0]).toBeLessThanOrEqual(hi);
    });
  });
  it('gives the shader square card axes', () => {
    for (const rig of [PAPER, COBALT, NIGHT]) {
      const u = packRig(rig);
      for (let i = 0; i < rig.cards.length; i++) {
        const x = u.x.subarray(i * 3, i * 3 + 3);
        const y = u.y.subarray(i * 3, i * 3 + 3);
        expect(x[0]! * y[0]! + x[1]! * y[1]! + x[2]! * y[2]!).toBeCloseTo(0, 5);
        expect(Math.hypot(...x)).toBeCloseTo(1, 5);
      }
    }
  });
});

import type { Group, Matrix4, Object3D, PerspectiveCamera } from 'three';

/** Types for the parts of product.js the site uses. The file itself is VANTA's. One line of it differs, see documentation/architecture.md. */

/** target x, y, z in mm, azimuth and elevation in degrees, distance in mm, sideways shift of the picture */
export type Cam = [number, number, number, number, number, number, number];

export class Product {
  constructor(scene: object, base?: string);
  readonly group: Group;
  /** the tilted deck in the world */
  readonly deck: Matrix4;
  readonly time: {
    camera(t: number): Cam;
    /** how much of the board wears edition i */
    share(i: number): number;
    /** how far each keycap is above its place, in mm */
    readonly cap: Float32Array;
  };
  /** the switches, and the plate, foam and circuit board: drawn only while they can be seen */
  readonly switch: Object3D;
  readonly inside: Object3D;
  readonly held: Uint8Array;
  readonly paint: { from: number; to: number; t: number; done: boolean } | null;
  lampLimit: number;
  /** nine painted materials in three colourways, and the brightness of the picture */
  readonly u: { uWays: { value: Float32Array }; uGain: { value: number } };
  load(): Promise<this>;
  /** moves everything to second t of the film */
  set(t: number): Cam;
  /** advances what the visitor started. True while something moves */
  tick(dt: number): boolean;
  hold(key: number, down: boolean): void;
  repaint(edition: number): void;
}

export function aim(camera: PerspectiveCamera, scene: { sensor: number; lens: number }, cam: Cam, aspect: number): void;

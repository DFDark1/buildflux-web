import type { BufferGeometry, Material, Mesh, PerspectiveCamera } from 'three';
import type { View } from './place';
import { aim, type Cam, type Product } from './product';
import data from './scene.json';

/** The shape of window that the tall views are composed for. */
const PHONE = 390 / 844;

/**
 * Changes the film's own camera by what a place on the page wants. The lamps follow the camera as if
 * the board stood on a turntable, so they have to know its real place.
 */
export function follow(product: Product, view: () => View | undefined) {
  const { time } = product;
  const film = time.camera.bind(time);
  time.camera = (t) => {
    const c = film(t);
    const v = view();
    c[3] += v?.az ?? 0;
    c[4] += v?.el ?? 0;
    c[5] *= v?.dist ?? 1;
    c[6] *= 1 - (v?.centre ?? 0);
    return c;
  };
}

/** Points the camera, for this shape of window. The live keyboard and the pictures that stand in for it both use this. */
export function look(camera: PerspectiveCamera, v: View, cam: Cam, aspect: number) {
  aim(camera, data, cam, aspect);
  const m = camera.projectionMatrix.elements;
  const aside = m[8]!;
  // the shape of window that decides how much is seen, where it is not the film's own rule
  const shape = v.tall ? aspect + (PHONE - aspect) * v.tall : v.cover && aspect > 16 / 9 ? aspect : 0;
  if (shape) {
    camera.fov = (360 / Math.PI) * Math.atan(data.sensor / (2 * data.lens) / shape);
    camera.updateProjectionMatrix();
  }
  m[8] = aside + (2 * (v.side ?? 0)) / aspect;
  m[9] = -((v.lift ?? 0) + 2 * (v.rise ?? 0) * aspect);
  for (const i of [0, 5, 8, 9] as const) m[i]! *= v.zoom ?? 1;
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  camera.updateMatrixWorld();
}

/**
 * The letters lie on the keys like a film. The light model is rounded, so on some keys, Tab for one,
 * they are a few hundredths of a millimetre too deep. The film never looks straight down, where that
 * can be seen, but visitors can. This draws them a tenth of a millimetre higher.
 */
export function raiseLetters(product: Product) {
  const letters = product.group.getObjectByName('legends') as Mesh<BufferGeometry, Material> | undefined;
  if (letters) letters.material.polygonOffsetUnits = -400;
}

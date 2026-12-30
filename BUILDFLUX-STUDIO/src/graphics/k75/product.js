// The keyboard in the browser: loads the light model and moves it along the timeline.
import {
  BufferAttribute, DataTexture, FloatType, GLSL3, Group, HalfFloatType, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Matrix3, Matrix4, Mesh,
  NearestFilter, RawShaderMaterial, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType, Vector2, Vector3, Vector4,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { Timeline, ramp } from './timeline.js';
import { MAX_LAMPS, fieldFragment, fieldVertex, floorFragment, floorVertex, fragment, vertex } from './shaders.js';

const GROUPS = ['floor', 'caps', 'accent', 'case', 'plate', 'inside', 'sample'];
const GROUP_OF = { alpha: 1, mod: 1, legend: 1, accent: 2, accent_legend: 2, upper: 3, lower: 3, cut: 3, engraved: 3, status: 3, plate: 4 };
const RAD = Math.PI / 180;

/** The lamps one kind of surface can see, as shader arrays. Dark lamps cost nothing. */
class LampSet {
  constructor(lamps) {
    this.lamps = lamps;
    const f = () => ({ value: new Float32Array(MAX_LAMPS * 3) });
    this.uniforms = { uLampN: { value: 0 }, uLampM: { value: new Int32Array(MAX_LAMPS) }, uLampP: f(), uLampX: f(), uLampY: f(), uLampC: f(), uLampF: f() };
  }

  update(level, limit = MAX_LAMPS) {
    const u = this.uniforms;
    let on = this.lamps.filter((l) => l.level * level[l.name] > 0.004);
    if (on.length > limit) on = on.sort((a, b) => b.weight * level[b.name] - a.weight * level[a.name]).slice(0, limit);
    on.forEach((l, i) => {
      const k = l.level * level[l.name];
      u.uLampM.value[i] = l.mask;
      l.p.toArray(u.uLampP.value, i * 3);
      l.x.toArray(u.uLampX.value, i * 3);
      l.y.toArray(u.uLampY.value, i * 3);
      u.uLampC.value.set([l.color[0] * k, l.color[1] * k, l.color[2] * k], i * 3);
      u.uLampF.value.set(l.fade ? [' xyc'.indexOf(l.fade[0]), l.fade[1], l.fade[2]] : [0, 1, 1], i * 3);
    });
    u.uLampN.value = on.length;
  }
}

/** Fine blasted or moulded surface as a small repeating slope map, made on the spot. */
function grainTexture(size = 128) {
  const h = new Float32Array(size * size);
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let i = 0; i < h.length; i++) h[i] = rnd();
  const at = (a, x, y) => a[((y + size) % size) * size + ((x + size) % size)];
  const soft = h.map((_, i) => { const x = i % size; const y = (i / size) | 0; let s = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) s += at(h, x + a, y + b); return s / 9; });
  const d = new Uint8Array(size * size * 4);
  for (let i = 0; i < h.length; i++) {
    const x = i % size; const y = (i / size) | 0;
    d[i * 4] = 127.5 + 380 * (at(soft, x + 1, y) - at(soft, x - 1, y));
    d[i * 4 + 1] = 127.5 + 380 * (at(soft, x, y + 1) - at(soft, x, y - 1));
    d[i * 4 + 3] = 255;
  }
  const t = new DataTexture(d, size, size, RGBAFormat, UnsignedByteType);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
  t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export class Product {
  constructor(scene, base = './') {
    this.s = scene;
    this.base = base;
    this.time = new Timeline(scene);
    this.group = new Group();
    this.bytes = 0;
    this.lampLimit = MAX_LAMPS;
    // what the visitor does, on top of the film
    const n = this.time.n;
    this.depth = new Float32Array(n);
    this.spark = new Float32Array(n);
    this.held = new Uint8Array(n);
    this.paint = null;
  }

  /** The visitor presses or releases key number i. */
  hold(i, down) { this.held[i] = down ? 1 : 0; }

  /** A wave of key presses changes the whole keyboard to colourway 0, 1 or 2. */
  repaint(to) {
    if (this.paint && !this.paint.done) return;
    const from = this.paint ? this.paint.to : 0;
    if (from !== to) this.paint = { from, to, t: 0, done: false };
  }

  /** Advance what the visitor started by dt seconds. True while something moves. */
  tick(dt) {
    let moving = false;
    for (let i = 0; i < this.time.n; i++) {
      const to = this.held[i];
      const d = this.depth[i];
      if (to || d > 0.001 || this.spark[i] > 0.004) {
        this.depth[i] = d + (to * this.s.travelMm - d) * (1 - Math.exp(-dt / (to ? 0.016 : 0.045)));
        this.spark[i] = to ? 1 : this.spark[i] * Math.exp(-dt / 0.35);
        moving = true;
      } else this.depth[i] = this.spark[i] = 0;
    }
    const p = this.paint;
    if (p && !p.done) {
      p.t += dt;
      moving = true;
      if (p.t > 2.2) { p.done = true; if (p.to === 0) this.paint = null; }
    }
    return moving;
  }

  async #fetch(name) {
    const r = await fetch(this.base + name);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const b = await r.arrayBuffer();
    this.bytes += b.byteLength;
    return b;
  }

  async load() {
    const [model, ltc] = await Promise.all([this.#fetch('k75.glb'), this.#fetch('ltc.bin')]);
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const gltf = await loader.parseAsync(model, '');
    gltf.scene.updateMatrixWorld(true);
    const geo = {};
    gltf.scene.traverse((o) => { if (o.isMesh) geo[o.name] = [o.geometry, o.matrixWorld.clone()]; });
    this.#uniforms(ltc);
    this.#build(geo);
    return this;
  }

  #uniforms(ltc) {
    const { s } = this;
    const half = (from, n, format) => {
      const t = new DataTexture(new Uint16Array(ltc, from, 64 * 64 * n), 64, 64, format, HalfFloatType);
      t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true;
      return t;
    };
    this.keyData = new Float32Array(this.time.n * 2 * 4);
    s.keys.forEach((k, i) => this.keyData.set([k.x, k.u, k.group, 0], (this.time.n + i) * 4));
    this.keyTexture = new DataTexture(this.keyData, this.time.n, 2, RGBAFormat, FloatType);
    this.keyTexture.minFilter = this.keyTexture.magFilter = NearestFilter;
    this.lamps = s.lamps.map((l) => ({
      ...l, mask: l.hits.reduce((m, h) => m | (1 << GROUPS.indexOf(h)), 0), p0: new Vector3(...l.pos), x0: new Vector3(...l.ex), y0: new Vector3(...l.ey),
      p: new Vector3(...l.pos), x: new Vector3(...l.ex), y: new Vector3(...l.ey), weight: l.level * new Vector3(...l.ex).length() * new Vector3(...l.ey).length() * l.hits.length,
    }));
    const forBoard = this.lamps.filter((l) => l.hits.some((h) => h !== 'floor' && h !== 'sample'));
    this.sets = { board: new LampSet(forBoard), sample: new LampSet(this.lamps.filter((l) => l.hits.includes('sample'))), floor: new LampSet(this.lamps.filter((l) => l.hits.includes('floor'))) };
    this.deck = new Matrix4();
    const mats = s.materials;
    this.u = {
      uLtc1: { value: half(0, 4, RGBAFormat) }, uLtc2: { value: half(64 * 64 * 8, 2, RGFormat) },
      uDeck: { value: this.deck }, uKeys: { value: this.keyTexture }, uGain: { value: 1 }, uWorld: { value: new Vector3() },
      uMatA: { value: new Float32Array(mats.flatMap((m) => [...m.color.map((c) => (m.key === 'plate' ? c * 0.63 : c)), m.rough])) },
      uMatB: { value: new Float32Array(mats.flatMap((m) => [m.metal, m.f0, m.edge, GROUP_OF[m.key] ?? 5])) },
      uWays: { value: new Float32Array(Object.values(s.ways).flat(2)) },
      uLayer: { value: new Float32Array(s.layers.length * 3) }, uRig: { value: new Float32Array(s.rig.length * 3) }, uSpring: { value: new Float32Array([s.spring[0], 1]) },
      uBack: { value: new Vector4(0, 0, ...s.wave.at) }, uGlow: { value: new Vector4(s.glow.legend, 1.3, s.glow.film_seen, s.glow.ember) },
      uOpen: { value: 0 }, uSampleKey: { value: -1 }, uSense: { value: 0 }, uPaint: { value: new Vector4() }, uStatus: { value: new Float32Array(3) }, uFront: { value: new Vector3() }, uDir: { value: new Vector4(...s.dir, s.s0, s.soft) },
      uGrain: { value: grainTexture() }, uGrainAmount: { value: 0.16 }, uField: { value: 0 },
      uFloor: { value: new Vector4(...s.floor.color, 0.235) }, uFloorF0: { value: s.floor.f0 }, uBox: { value: [new Vector4(), new Vector4(161, 68.5, 13, 0)] }, uBoxTilt: { value: new Matrix3() },
      // found by comparing with the Blender frames, see src/tune.js
      uCapsTop: { value: 13.6 }, uFloorLight: { value: 0 }, uOpenTune: { value: new Vector2(0.5, 0.15) }, uTune: { value: new Vector4(1.6, 1, 0.43, 0.11) }, uTune2: { value: new Vector4(0.14, 0.23, 0.875, 0.75) },
    };
    const a = 5 * RAD;                                          // the board as a slab, for its mirror image in the floor
    this.u.uBoxTilt.value.set(1, 0, 0, 0, Math.cos(a), Math.sin(a), 0, -Math.sin(a), Math.cos(a));
  }

  #build(geo) {
    const { s, u } = this;
    const index = (k) => s.materials.findIndex((m) => m.key === k);
    const v3 = (c) => `vec3(${c.map((x) => x.toFixed(5)).join(',')})`;
    const defines = {
      N_MAT: s.materials.length, MAX_LAMPS, STEM: index('stem'), FILM: index('film'), STATUS: index('status'), LED: index('led'), SENSOR: index('cut_sensor'),
      GLOW: v3(s.glow.color), AMBER: v3(s.glow.status), EMBER: v3(s.ways.accent[0]), CAP_SEAT: s.capSeat.toFixed(2),
    };
    const add = (name, kind, set, order, more = {}) => {
      const [g, m] = geo[name];
      g.morphAttributes = {};
      const material = new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: vertex, fragmentShader: fragment, defines: { ...defines, [kind]: 1, ...more }, uniforms: { ...u, ...set.uniforms, uLocal: { value: m } } });
      const mesh = new Mesh(g, material);
      mesh.name = name; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
      this.group.add(mesh);
      this[name] = mesh;
      return mesh;
    };
    const { board, sample, floor } = this.sets;
    add('caps', 'CAPS', board, 0, { GRAIN: 1 });
    const l = add('legends', 'CAPS', board, 1).material;
    l.polygonOffset = true; l.polygonOffsetFactor = -1; l.polygonOffsetUnits = -4;
    add('shell', 'BOARD', board, 2, { GRAIN: 1 });
    add('inside', 'INSIDE', board, 3);
    const inst = new InstancedBufferGeometry().copy(geo.switch[0]);
    inst.instanceCount = this.time.n;
    inst.setAttribute('_unused', new BufferAttribute(new Float32Array(1), 1));
    inst.deleteAttribute('_unused');
    geo.switch[0] = inst;
    add('switch', 'SWITCH', board, 4);
    add('sample', 'SAMPLE', sample, 5, { GRAIN: 1 });
    const extra = (name, vs, fs, set, order, opt = {}) => {
      const [g, m] = geo[name];
      const mesh = new Mesh(g, new RawShaderMaterial({ glslVersion: GLSL3, vertexShader: vs, fragmentShader: fs, defines: { MAX_LAMPS }, uniforms: { ...u, ...(set?.uniforms ?? {}), uLocal: { value: m } }, ...opt }));
      mesh.name = name; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = order;
      this.group.add(mesh);
      this[name] = mesh;
    };
    extra('floor', floorVertex, floorFragment, floor, 9);
    extra('field', fieldVertex, fieldFragment, null, 10, { transparent: true, depthWrite: false });
  }

  /** Move everything to time t (seconds). Returns the camera values. */
  set(t) {
    const { s, u, time } = this;
    const cam = time.camera(t);
    time.keys(t);
    const lv = time.lights(t, cam);
    // keys
    const K = this.keyData;
    const p = this.paint;
    const { speed, down, up, dip, sampleKey } = s;
    let light = 0;
    for (let i = 0; i < time.n; i++) {
      const row = (time.n + i) * 4;
      let press = Math.max(time.press[i], this.depth[i]);
      let mix = 0;
      if (p) {
        const tau = p.t - time.diagonal[i] / speed;
        press = Math.max(press, dip * ramp(tau, 0, down) * (1 - ramp(tau, down, down + up)));
        mix = ramp(tau, down - 0.05, down + 0.07);
        light += p.to === 1 ? mix : p.from === 1 ? 1 - mix : 0;
      }
      time.press[i] = press;
      K[row + 2] = mix;
      K[row + 3] = this.spark[i];
    }
    u.uPaint.value.set(p ? 1 : 0, p?.from ?? 0, p?.to ?? 0, p ? speed * (p.t - down) : 0);
    for (let i = 0; i < time.n; i++) { K[i * 4] = time.press[i]; K[i * 4 + 1] = time.cap[i]; K[i * 4 + 2] = time.switchLift[i]; K[i * 4 + 3] = time.phase[i]; }
    this.keyTexture.needsUpdate = true;
    // layers
    const slide = time.gasketSlide(t);
    const L = u.uLayer.value;
    let open = 0;
    s.layers.forEach((n, i) => {
      const base = n.startsWith('GASKET') ? 'GASKETS' : n.startsWith('STATUS') ? 'UPPER_HOUSING' : n;
      const z = time.layer(t, base);
      let x = 0; let y = 0;
      if (n === 'FASTENERS') y = time.screwDrift(z);
      if (n === 'GASKET_FRONT') y = -slide; else if (n === 'GASKET_REAR') y = slide; else if (n === 'GASKET_LEFT') x = -slide; else if (n === 'GASKET_RIGHT') x = slide;
      L[i * 3] = x; L[i * 3 + 1] = y; L[i * 3 + 2] = z;
      open = Math.max(open, Math.abs(z));
    });
    const hover = time.hover(t);
    this.deck.makeRotationX(s.deck.angle * RAD).setPosition(0, s.deck.y0, s.deck.z0 + hover);
    // sample
    const [rear, front, field, shown] = time.sample(t);
    const press = shown ? time.press[sampleKey] : 0;
    const k = s.keys[sampleKey];
    [rear, front].forEach((z, h) => [0, 1, 2, 3].forEach((c) => u.uRig.value.set([k.x, k.u, z - (h === 0 && (c === 1 || c === 2) ? press : 0)], (h * 4 + c) * 3)));
    u.uSpring.value[1] = 1 - press / (s.spring[1] - s.spring[0]);
    u.uOpen.value = Math.min(1, Math.max(0, (rear - front) / 16));
    u.uSampleKey.value = shown ? sampleKey : -1;
    u.uField.value = field;
    u.uSense.value = 3 * field * (press / s.travelMm) ** 1.6;
    // light
    u.uBack.value.set(...time.backlight(t), ...s.wave.at);
    u.uStatus.value.set(time.status(t));
    u.uFront.value.set(...time.fronts(t));
    u.uWorld.value.set(...s.world).multiplyScalar(lv.World);
    u.uGain.value = 2 ** (p ? (-0.5 * light) / time.n : time.exposure());
    this.#swing(time.turn(cam));
    this.sets.board.update(lv, this.lampLimit);
    this.sets.floor.update(lv, this.lampLimit);
    if (shown) this.sets.sample.update(lv, this.lampLimit);
    u.uFloorLight.value = lv.Floor_Glow;
    u.uCapsTop.value = 13.6 + time.cap.reduce((a, b) => a + b, 0) / time.n;
    u.uBox.value[0].set(0, 0, 15 + hover + time.layer(t, 'LOWER_HOUSING'), 0);
    // draw only what can be seen
    this.sample.visible = shown > 0;
    this.field.visible = field > 0;
    this.inside.visible = this.switch.visible = open > 0.01 || shown > 0 || time.cap.some((mm) => mm > 0); // the keycaps leave before any layer does
    return cam;
  }

  /** Some lamps stay opposite the lens, as if the board stood on a turntable. */
  #swing([az, el]) {
    const c = new Vector3(...this.s.hero.slice(0, 3));
    const turn = new Matrix4().makeRotationZ(az * RAD);
    for (const l of this.lamps) {
      if (!l.follow) continue;
      const m = turn.clone();
      const r = l.p0.clone().sub(c);
      if (l.name === 'Floor_Glow') m.multiply(new Matrix4().makeRotationAxis(new Vector3(-r.y, r.x, 0).normalize(), -el * RAD));
      l.p.copy(r).applyMatrix4(m).add(c);
      l.x.copy(l.x0).transformDirection(m).multiplyScalar(l.x0.length());
      l.y.copy(l.y0).transformDirection(m).multiplyScalar(l.y0.length());
    }
  }
}

/** Places a camera as in Blender: 80 mm lens on a 36 mm sensor, picture shifted for the headline. */
export function aim(camera, scene, cam, aspect) {
  const [x, y, z, az, el, dist, shift] = cam;
  const a = az * RAD; const e = el * RAD;
  camera.up.set(0, 0, 1);
  camera.position.set(x + dist * Math.cos(e) * Math.sin(a), y - dist * Math.cos(e) * Math.cos(a), z + dist * Math.sin(e));
  camera.lookAt(x, y, z);
  // wide windows keep the height of the 16:9 picture, narrow ones its width
  const w = scene.sensor / (2 * scene.lens);
  const half = aspect >= 16 / 9 ? (w * 9) / 16 : w / aspect;
  camera.fov = (2 * Math.atan(half)) / RAD;
  camera.aspect = aspect;
  camera.near = Math.max(4, dist * 0.22);
  camera.far = dist + 5200;
  camera.updateProjectionMatrix();
  if (aspect >= 1.2) camera.projectionMatrix.elements[8] = -2 * shift * Math.min(1, 16 / 9 / aspect);
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
}

/**
 * VANTA's keyboard on a page of this site.
 *
 * Model, light and choreography are the project's own files, copied unchanged from VANTA-K75/web-test:
 * product.js, timeline.js, shaders.js, scene.json, and k75.glb and ltc.bin in public/projects/vanta/live.
 * This file gives them a canvas, a camera for every shape of window, and hands. There is one keyboard
 * per visit. Its canvas moves to whichever place on the page is on screen.
 */
import { LinearSRGBColorSpace, Matrix4, PerspectiveCamera, Scene, Vector3, WebGLRenderer } from 'three';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { Keys } from './keys';
import type { View } from './place';
import { Product, aim } from './product';
import data from './scene.json';

export interface Place {
  el: HTMLElement;
  view: View;
  /** after every picture: the moment it shows, and the edition */
  onFrame?(t: number, edition: number): void;
  /** this device cannot keep up, even with fewer pixels */
  onTooSlow(): void;
}

const FILES = '/projects/vanta/live/';
/** pixels per CSS pixel: smooth edges on coarse screens too, and never less than this */
const SHARP = [1.5, 2] as const;
const COARSEST = 0.85;
/** the height of the key tops above the plate while the keyboard is closed, mm */
const TOPS = 12.6;
/** the seconds of the film during which the keys lie where a finger expects them */
const closed = (t: number) => t < 7.6 || t > 26.2;
const SAMPLE = [10.9, 14.5] as const;

const insist = () => (globalThis as { buildfluxInsist?: true | 'draft' }).buildfluxInsist;

export class Keyboard {
  readonly canvas = document.createElement('canvas');
  private renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera();
  private product = new Product(data, FILES);
  private keys = new Keys(data.keys);
  private toDeck = new Matrix4();
  private ray = [new Vector3(), new Vector3()] as const;

  /** where it is shown, latest last */
  private places: Place[] = [];
  private stopTick?: () => void;
  private stopSize?: () => void;
  private resting = 0;
  private t = 0;
  private drawn: View = { t: -1 };
  private dirty = true;
  private ratio: number;
  private pressed = new Map<string, number>();
  private last = 0;
  private times: number[] = [];
  private slow = 0;

  private static one?: Promise<Keyboard>;
  /** The keyboard of this visit. Loads it the first time. */
  static get() {
    return (Keyboard.one ??= new Keyboard().load().catch((e) => {
      Keyboard.one = undefined;
      throw e;
    }));
  }

  private constructor() {
    this.renderer = new WebGLRenderer({ canvas: this.canvas, antialias: insist() !== 'draft', powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = LinearSRGBColorSpace; // the shader writes finished colours
    this.renderer.setClearColor(0x000000);
    this.renderer.debug.checkShaderErrors = process.env.NODE_ENV !== 'production';
    this.ratio = insist() === 'draft' ? 0.3 : Math.min(SHARP[1], Math.max(SHARP[0], devicePixelRatio));
    if (insist() === 'draft') this.product.lampLimit = 5;
    // the browser checks look at the keyboard through this
    if (insist()) (globalThis as { buildfluxKeyboard?: Keyboard }).buildfluxKeyboard = this;
    // a driver can take the picture away at any time. The still stands in until it is back
    this.canvas.addEventListener('webglcontextlost', () => delete this.canvas.parentElement?.dataset.live);
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.dirty = true;
      if (this.canvas.parentElement) this.canvas.parentElement.dataset.live = '';
    });
    // the lamps follow the camera as if the board stood on a turntable, so they have to know its real place
    const { time } = this.product;
    const film = time.camera.bind(time);
    time.camera = (t) => {
      const c = film(t);
      const v = this.place?.view;
      c[3] += v?.az ?? 0;
      c[4] += v?.el ?? 0;
      c[5] *= v?.dist ?? 1;
      c[6] *= 1 - (v?.centre ?? 0);
      return c;
    };
  }

  private async load() {
    await this.product.load();
    this.scene.add(this.product.group);
    this.product.set(6.75);
    await this.renderer.compileAsync(this.scene, this.camera);
    return this;
  }

  private get place(): Place | undefined {
    return this.places.at(-1);
  }

  /** Shows the keyboard in `place` until the returned function is called. */
  show(place: Place): () => void {
    this.places.push(place);
    this.settle();
    return () => {
      const current = this.place === place;
      this.places = this.places.filter((p) => p !== place);
      if (current) this.settle();
    };
  }

  /** The canvas goes where it is wanted, or rests. */
  private settle() {
    this.stopTick?.();
    this.stopSize?.();
    this.release();
    removeEventListener('keydown', this.type);
    removeEventListener('keyup', this.type);
    removeEventListener('blur', this.release);
    clearTimeout(this.resting);
    const { place } = this;
    if (!place) {
      // the picture stays for a moment, for a page that is closing. Then the memory is given back
      this.resting = window.setTimeout(() => this.renderer.setSize(1, 1, false), 2500);
      return;
    }
    this.t = place.view.t;
    this.last = 0;
    this.times.length = 0;
    this.dirty = true;
    addEventListener('keydown', this.type);
    addEventListener('keyup', this.type);
    addEventListener('blur', this.release);
    this.stopSize = onResize(place.el, () => {
      this.fit();
      this.draw();
      const before = this.canvas.parentElement;
      if (before === place.el) return;
      // the place it leaves shows its still again
      if (before) delete before.dataset.live;
      place.el.append(this.canvas);
      place.el.dataset.live = '';
    });
    this.stopTick = onTick((now, dt) => this.tick(now, dt));
  }

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.place!.el;
    this.renderer.setPixelRatio(this.ratio);
    this.renderer.setSize(w, h, false);
    this.dirty = true;
  }

  private tick(now: number, dt: number) {
    const place = this.place!;
    const { view } = place;
    if (Math.abs(view.t - this.t) > 5e-4) {
      // real time, not the ticker's shortened step: a slow device takes bigger steps instead of falling behind
      const passed = this.last ? (now - this.last) / 1000 : dt;
      this.t += (view.t - this.t) * (1 - Math.exp(-passed * 7));
      this.dirty = true;
    }
    if (view !== this.drawn) this.dirty = true;
    // an edition chosen by hand lasts as long as its scene
    const { paint } = this.product;
    if (paint?.done && paint.to !== 0 && (this.t < 26.3 || this.t > 35.3)) this.product.repaint(0);
    const moving = this.product.tick(dt);
    if (!this.dirty && !moving) {
      this.last = this.times.length = 0;
      return;
    }
    this.draw();
    if (this.last) this.pace(now - this.last);
    this.last = now;
  }

  /** Fewer pixels if this device cannot keep up, and a word to the page if that does not help. */
  private pace(ms: number) {
    if (insist()) return;
    this.times.push(ms);
    if (this.times.length < 30) return;
    const mean = this.times.reduce((a, b) => a + b) / this.times.length;
    this.times.length = 0;
    this.slow = mean > 24 ? this.slow + 1 : 0;
    if (this.slow < 2) return;
    if (this.ratio > COARSEST) {
      this.slow = 0;
      this.ratio = Math.max(COARSEST, this.ratio * 0.8);
      this.fit();
    } else if (mean > 55 && this.slow > 3) this.place!.onTooSlow();
  }

  private draw() {
    const { camera } = this;
    const { view, el } = this.place!;
    const aspect = el.clientWidth / Math.max(1, el.clientHeight);
    this.drawn = view;
    this.dirty = false;
    aim(camera, data, this.product.set(this.t), aspect);
    if (view.cover && aspect > 16 / 9) {
      // like a picture that covers its frame: always the whole width
      camera.fov = (360 / Math.PI) * Math.atan(data.sensor / (2 * data.lens) / aspect);
      camera.updateProjectionMatrix();
    }
    camera.projectionMatrix.elements[9] = -(view.lift ?? 0);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    this.renderer.render(this.scene, camera);
    this.place!.onFrame?.(this.t, this.edition);
  }

  /** Colours the whole keyboard: 0 Obsidian, 1 Chalk, 2 Cobalt. */
  repaint(edition: number) {
    this.product.repaint(edition);
  }

  /** Which edition is on, or on its way: chosen by the visitor, otherwise by the film. */
  get edition(): number {
    const { paint, time } = this.product;
    if (paint) return paint.to;
    // the one that most keys wear
    const chalk = time.share(1);
    const cobalt = time.share(2);
    return Math.max(chalk, cobalt) < 1 - chalk - cobalt ? 0 : chalk > cobalt ? 1 : 2;
  }

  // -- hands ------------------------------------------------------------------------------------
  /** one finger, mouse or key of the visitor holds at most one key */
  private press(who: string, key: number | undefined) {
    const before = this.pressed.get(who);
    if (before === key) return;
    if (key === undefined) this.pressed.delete(who);
    else this.pressed.set(who, key);
    if (before !== undefined && ![...this.pressed.values()].includes(before)) this.product.hold(before, false);
    if (key !== undefined) this.product.hold(key, true);
  }

  private release = () => {
    this.pressed.clear();
    this.product.held.fill(0);
  };

  /** The page keeps the key press. The keyboard only follows along. */
  private type = (e: KeyboardEvent) => {
    if (e.target instanceof HTMLElement && e.target.matches('input, textarea, select')) return;
    const key = this.keys.typed(e.code);
    if (key !== undefined) this.press(e.code, e.type === 'keydown' ? key : undefined);
  };

  /** A finger or the mouse at a place on the screen, or gone. */
  touch(who: string, at?: { clientX: number; clientY: number }) {
    if (!at || !this.place) return this.press(who, undefined);
    if (closed(this.t)) return this.press(who, this.keyBelow(at.clientX, at.clientY));
    // while the cut switch is shown, its key can be pressed anywhere
    const cut = this.t > SAMPLE[0] && this.t < SAMPLE[1] && who !== 'mouse over';
    this.press(who, cut ? data.sampleKey : undefined);
  }

  private keyBelow(clientX: number, clientY: number): number | undefined {
    const r = this.canvas.getBoundingClientRect();
    const [from, to] = this.ray;
    const x = ((clientX - r.left) / r.width) * 2 - 1;
    const y = 1 - ((clientY - r.top) / r.height) * 2;
    // both ends of the line of sight, seen from the tilted deck
    this.toDeck.copy(this.product.deck).invert();
    from.set(x, y, -1).unproject(this.camera).applyMatrix4(this.toDeck);
    to.set(x, y, 1).unproject(this.camera).applyMatrix4(this.toDeck);
    const k = (TOPS - from.z) / (to.z - from.z);
    return k > 0 ? this.keys.at(from.x + (to.x - from.x) * k, from.y + (to.y - from.y) * k) : undefined;
  }

  /** For the browser checks. */
  get state() {
    return { t: this.t, goal: this.place?.view.t, held: [...this.product.held.keys()].filter((i) => this.product.held[i]).map((i) => data.keys[i]!.id), edition: this.edition, ratio: this.ratio };
  }
}

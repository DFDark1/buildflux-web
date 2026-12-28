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
import { follow, look, raiseLetters } from './camera';
import { Keys } from './keys';
import type { Look } from './looks';
import type { View } from './place';
import { Product } from './product';
import data from './scene.json';

export interface Place {
  el: HTMLElement;
  view: View;
  /** 0 Obsidian, 1 Chalk, 2 Cobalt */
  edition: number;
  /** colours that the visitor put together, instead of an edition */
  look?: Look;
  /** the live keyboard has come, or gone */
  onLive?(live: boolean): void;
  /** the visitor pressed a key: typed, clicked or tapped */
  onKey?(id: string): void;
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

  /** places on the page and how many pixels of them are on screen */
  private seen = new Map<Place, number>();
  private place?: Place;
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
  /** the edition, or the look, that is on or on its way */
  private worn: number | string = 0;
  /** the colours of the three editions as they came with the model */
  private editions?: Float32Array;
  /** how many stops darker the picture is for light colours: before the last change, and after it */
  private dim = [0, 0];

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
    follow(this.product, () => this.place?.view);
  }

  private async load() {
    await this.product.load();
    raiseLetters(this.product);
    this.scene.add(this.product.group);
    this.product.set(6.75);
    await this.renderer.compileAsync(this.scene, this.camera);
    return this;
  }

  /**
   * Tells how many pixels of a place are on screen. The canvas goes where most of it can be seen, and
   * stays there until another place shows clearly more.
   */
  see(place: Place, pixels: number) {
    if (pixels > 0) this.seen.set(place, pixels);
    else this.seen.delete(place);
    const now = this.place;
    const most = [...this.seen.entries()].sort((a, b) => b[1] - a[1])[0];
    if (!most) return now && this.move(undefined);
    if (most[0] !== now && (!now || most[1] > (this.seen.get(now) ?? 0) * 1.2)) this.move(most[0]);
  }

  /** A place is taken off the page. */
  leave(place: Place) {
    this.seen.delete(place);
    if (this.place === place) this.move(undefined, false);
    place.el.querySelectorAll('canvas').forEach((c) => c !== this.canvas && c.remove());
  }

  private move(place: Place | undefined, keep = true) {
    const before = this.place;
    this.stopTick?.();
    this.stopSize?.();
    this.release();
    removeEventListener('keydown', this.type);
    removeEventListener('keyup', this.type);
    removeEventListener('blur', this.release);
    clearTimeout(this.resting);
    if (before) {
      if (keep && before.el.isConnected) this.leavePicture(before.el);
      delete before.el.dataset.live;
      before.onLive?.(false);
    }
    this.place = place;
    if (!place) {
      // give the memory back when nothing shows the keyboard for a while
      this.resting = window.setTimeout(() => this.renderer.setSize(1, 1, false), 2500);
      return;
    }
    this.t = place.view.t;
    this.dress(place, true);
    this.last = 0;
    this.times.length = 0;
    addEventListener('keydown', this.type);
    addEventListener('keyup', this.type);
    addEventListener('blur', this.release);
    this.stopSize = onResize(place.el, () => {
      this.fit();
      this.draw();
      if (place.el.dataset.live !== undefined) return;
      // also when it comes back to the place it left last: its own copy lies on top of it there
      place.el.append(this.canvas);
      place.el.querySelectorAll('canvas').forEach((c) => c !== this.canvas && c.remove());
      place.el.dataset.live = '';
      place.onLive?.(true);
    });
    this.stopTick = onTick((now, dt) => this.tick(now, dt));
  }

  /** Gives the keyboard the colours of a place, as a wave across the board. In a new place it has them from the start. */
  private dress(place: Place, atOnce = false) {
    const { product } = this;
    const ways = product.u.uWays.value;
    this.editions ??= ways.slice();
    const finish = () => {
      while (product.paint && !product.paint.done) product.tick(0.1);
    };
    if (atOnce) {
      finish();
      product.repaint(0);
      finish();
      ways.set(this.editions);
    }
    // A look of its own is written over Chalk or Cobalt, whichever is not on. Obsidian is what the film
    // falls back to, so it always stays. The next place gets the colours of the editions back
    const to = place.look ? (product.paint?.to === 1 ? 2 : 1) : place.edition;
    place.look?.colours.forEach((v, i) => (ways[9 * Math.floor(i / 3) + 3 * to + (i % 3)] = v));
    this.dim = [this.dim[1]!, place.look?.dim ?? 0];
    this.worn = place.look?.id ?? place.edition;
    product.repaint(to);
    if (atOnce) finish();
  }

  /** What the canvas showed last stays where it was, so nothing jumps when it goes somewhere else. */
  private leavePicture(el: HTMLElement) {
    if (this.canvas.parentElement !== el) return;
    this.draw();
    const copy = document.createElement('canvas');
    copy.width = this.canvas.width;
    copy.height = this.canvas.height;
    copy.getContext('2d')!.drawImage(this.canvas, 0, 0);
    el.append(copy);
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
    if (view.exact && view.t !== this.t) {
      this.t = view.t;
      this.dirty = true;
    } else if (Math.abs(view.t - this.t) > 5e-4) {
      // real time, not the ticker's shortened step: a slow device takes bigger steps instead of falling behind
      const passed = this.last ? (now - this.last) / 1000 : dt;
      this.t += (view.t - this.t) * (1 - Math.exp(-passed * 7));
      this.dirty = true;
    }
    if (view !== this.drawn) this.dirty = true;
    // a colour chosen while the last one is still on its way waits for it, and makes it hurry
    const waiting = (place.look?.id ?? place.edition) !== this.worn;
    if (waiting && this.product.paint?.done !== false) this.dress(place);
    const moving = this.product.tick(waiting ? dt * 4 : dt);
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
    look(camera, view, this.product.set(this.t), aspect);
    if (this.place!.look) {
      const { paint, u } = this.product;
      const done = !paint || paint.done ? 1 : Math.min(1, paint.t / 1.8);
      u.uGain.value = 2 ** -(this.dim[0]! + (this.dim[1]! - this.dim[0]!) * done * done * (3 - 2 * done));
    }
    this.renderer.render(this.scene, camera);
  }

  /** What is on the screen as a file, with more pixels. The canvas is back to its own size before anything is shown. */
  photo(width: number): Promise<Blob | null> {
    const { clientWidth: w, clientHeight: h } = this.place!.el;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(width, Math.round((width * h) / w), false);
    this.draw();
    const file = new Promise<Blob | null>((done) => this.canvas.toBlob(done, 'image/jpeg', 0.93));
    this.fit();
    this.draw();
    return file;
  }

  /** Which colour is on, or on its way. */
  get edition(): number {
    return this.product.paint?.to ?? 0;
  }

  // -- hands ------------------------------------------------------------------------------------
  /** one finger, mouse or key of the visitor holds at most one key */
  private press(who: string, key: number | undefined) {
    const before = this.pressed.get(who);
    if (before === key) return;
    if (key === undefined) this.pressed.delete(who);
    else this.pressed.set(who, key);
    if (before !== undefined && ![...this.pressed.values()].includes(before)) this.product.hold(before, false);
    if (key === undefined) return;
    this.product.hold(key, true);
    if (who !== 'mouse over' && who !== 'demo') this.place?.onKey?.(data.keys[key]!.id);
  }

  /** Presses or releases a key of the board for the page itself. */
  strike(id: string, down: boolean) {
    this.press('demo', down ? data.keys.findIndex((k) => k.id === id) : undefined);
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
    return { t: this.t, goal: this.place?.view.t, held: [...this.product.held.keys()].filter((i) => this.product.held[i]).map((i) => data.keys[i]!.id), edition: this.edition, worn: this.worn, view: this.place?.view, ratio: this.ratio };
  }
}

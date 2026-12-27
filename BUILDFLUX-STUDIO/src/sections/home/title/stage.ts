import { Spring, approach, clamp, inOut, mix, smooth, smoother, span } from '@/animations/math';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { moveWall } from '@/components/grounds';
import { composeTitle, glyphs, type TitleLayout } from '@/graphics/letterforms';
import { extentAt, type SurfacePoint } from '@/graphics/ribbon/path';
import { RibbonRenderer, projectPoint, type Pose } from '@/graphics/ribbon/renderer';
import { COBALT, PAPER, mixRig } from '@/graphics/ribbon/rigs';
import { CAMPAIGN, LETTER, LINE, titleMetrics, type TitleMetrics } from './metrics';

export interface TitleParts {
  section: HTMLElement;
  stage: HTMLElement;
  svg: SVGSVGElement;
  /** the live sculpture is put in here */
  host: HTMLElement;
  wall: HTMLElement;
  grab: HTMLElement;
  pins: { el: HTMLElement; at: SurfacePoint }[];
  /** the line at the top of the campaign scene and its headline: on tall screens the object stands between them */
  heading: HTMLElement;
  headline: HTMLElement;
}

export interface TitleEvents {
  /** the campaign scene has arrived, or left */
  onScene(on: boolean): void;
  /** this device cannot keep up, not even at the lowest resolution */
  onTooSlow(): void;
}

const TAU = Math.PI * 2;
const OPENING = 1500;
/** where on the scroll the wall starts to open and where it has filled the stage */
export const WALL = [0.05, 0.6] as const;

/**
 * The opening of the site.
 *
 * One object and one word share the stage and are drawn from the same state every frame. The type
 * makes room for the sculpture: the width of its cell is the measured width of the turned object.
 * Scrolling opens the stem of the B into the wall of the first project; the object steps out of the
 * letter, turns once and lands in the campaign it comes from. Everything is a function of scroll
 * position, so going back is exact.
 */
export class TitleStage {
  private letters = glyphs();
  private paths: SVGPathElement[];
  private m!: TitleMetrics;
  private W = 0;
  private H = 0;
  private top = 0;
  private range = 1;
  private dpr = 1;

  private give = Array.from({ length: 7 }, () => new Spring(1, 1, 120, 17));
  private split = new Spring(0.5, 0.5, 120, 17);
  private spin = new Spring(0, 0, 21, 5.2);
  private bend = new Spring(0, 0, 90, 13);
  private lean = new Spring(0, 0, 40, 11);
  private pointer: { x: number; y: number } | null = null;
  private drag: { id: number; x: number; v: number; t: number } | null = null;
  private layout: TitleLayout | null = null;

  private opened = 1;
  private started = 0;
  private lastAngle: number | null = null;
  private awake = 0;
  private lastScroll = -1;
  private sway = 1;
  private scene = false;
  private heading = 0;
  private headline = 0;
  private stop: (() => void) | null = null;
  private slow = 0;
  private before = 0;
  private off = new AbortController();
  private settle: () => void;
  private io: IntersectionObserver;

  /** Takes over when the shaders are ready. Null if the page has been left in the meantime. */
  static async create(parts: TitleParts, events: TitleEvents, left: AbortSignal): Promise<TitleStage | null> {
    const coarse = matchMedia('(pointer: coarse)').matches;
    const ribbon = new RibbonRenderer(parts.host, coarse || innerWidth < 700 ? 'light' : 'high');
    try {
      await ribbon.ready();
      if (!left.aborted) return new TitleStage(ribbon, parts, events);
    } catch (e) {
      ribbon.dispose();
      throw e;
    }
    ribbon.dispose();
    return null;
  }

  private constructor(
    private ribbon: RibbonRenderer,
    private parts: TitleParts,
    private events: TitleEvents,
  ) {
    this.paths = [...parts.svg.querySelectorAll('path')];
    this.measure();

    if (parts.stage.dataset.phase === 'lines' && scrollY < this.H * 0.5) {
      this.opened = 0;
      parts.stage.dataset.phase = 'opening';
    } else parts.stage.dataset.phase = 'live';

    const signal = this.off.signal;
    addEventListener('pointermove', this.onMove, { signal, passive: true });
    document.documentElement.addEventListener('pointerleave', () => this.letGo(), { signal });
    parts.grab.addEventListener('pointerdown', this.onDown, { signal });
    parts.grab.addEventListener('pointerup', this.onUp, { signal });
    parts.grab.addEventListener('pointercancel', this.onUp, { signal });
    addEventListener('load', () => this.measure(), { signal, once: true });
    document.fonts?.ready.then(() => !signal.aborted && this.measure());

    this.settle = onResize(parts.stage, () => this.measure());
    this.io = new IntersectionObserver(([e]) => (e!.isIntersecting ? this.run() : this.pause()), { rootMargin: '10% 0px' });
    this.io.observe(parts.section);
    // the first frame is drawn before the poster is taken away
    this.frame(performance.now(), 0);
    parts.stage.dataset.webgl = 'on';
    // the scene has a layout only from now on
    this.measure();
  }

  private run() {
    // what moves by itself comes to rest within five seconds. Longer only in answer to somebody
    this.wake(3000);
    this.stop ??= onTick(this.frame);
  }
  private pause() {
    this.stop?.();
    this.stop = null;
  }
  private wake(ms = 7000) {
    this.awake = Math.max(this.awake, performance.now() + ms);
  }

  private read(name: string) {
    const e = document.createElement('i');
    e.style.cssText = `position:absolute;visibility:hidden;width:var(${name})`;
    this.parts.stage.append(e);
    const v = e.offsetWidth;
    e.remove();
    return v;
  }

  private measure() {
    const { stage, section } = this.parts;
    this.W = stage.clientWidth;
    this.H = stage.clientHeight;
    this.m = titleMetrics(this.W, this.H, this.read('--pad'), this.read('--nav'), this.read('--foot'));
    this.top = section.getBoundingClientRect().top + scrollY;
    this.range = Math.max(1, section.offsetHeight - this.H);
    this.heading = this.parts.heading.offsetTop + this.parts.heading.offsetHeight + 8;
    this.headline = this.parts.headline.offsetTop;
    // sharp, but never more than about four million pixels
    this.dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(4.2e6 / (this.W * this.H)));
    this.ribbon.resize(this.W, this.H, this.dpr);
    this.parts.svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
    this.wake(1500);
    this.lastScroll = -1;
  }

  private onMove = (e: PointerEvent) => {
    if (this.drag && e.pointerId === this.drag.id) {
      const d = this.drag;
      const dt = Math.max(1, e.timeStamp - d.t) / 1000;
      const turn = (e.clientX - d.x) / (this.size() * 1.5);
      this.spin.x += turn;
      this.spin.to = this.spin.x;
      d.v = mix(d.v, turn / dt, 0.35);
      d.x = e.clientX;
      d.t = e.timeStamp;
      this.wake();
      return;
    }
    if (e.pointerType !== 'mouse') return;
    this.pointer = { x: e.clientX, y: e.clientY };
    this.wake();
  };
  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.parts.grab.setPointerCapture(e.pointerId);
    this.drag = { id: e.pointerId, x: e.clientX, v: 0, t: e.timeStamp };
    this.parts.stage.dataset.held = '';
    this.wake();
  };
  private onUp = (e: PointerEvent) => {
    if (!this.drag || e.pointerId !== this.drag.id) return;
    const v = e.timeStamp - this.drag.t > 80 ? 0 : clamp(this.drag.v, -14, 14);
    this.drag = null;
    delete this.parts.stage.dataset.held;
    this.spin.v = v;
    // come to rest facing the same way, after however many turns the throw was worth
    this.spin.to = Math.round((this.spin.x + v * 0.32) / TAU) * TAU;
    this.wake();
  };
  private letGo() {
    this.pointer = null;
    this.wake();
  }

  /** One full turn, for the button. */
  turn() {
    this.spin.to += TAU;
    this.spin.v += 2.2;
    this.wake(9000);
  }

  /** Scroll position at which the campaign scene is complete. */
  sceneOffset() {
    return this.top + this.range * 0.8;
  }

  private size() {
    return this.m.size;
  }

  private frame = (now: number, dt: number) => {
    const { m, W, H, parts } = this;
    const scroll = clamp((scrollY - this.top) / this.range);
    if (scroll !== this.lastScroll) this.wake(3000);

    // opening
    if (this.opened < 1) {
      this.started ||= now;
      this.opened = span(now - this.started, 60, OPENING);
      this.wake(2000);
      if (this.opened >= 1) parts.stage.dataset.phase = 'live';
    }
    const open = inOut(this.opened);

    const calm = now > this.awake;
    this.sway = approach(this.sway, calm ? 0 : 1, 0.03, dt);
    if (
      calm && this.sway < 0.004 && scroll === this.lastScroll && this.spin.still && this.bend.still && this.lean.still &&
      this.give.every((g) => g.still)
    )
      return;
    this.lastScroll = scroll;

    // pointer
    const near = this.pointer && scroll < 0.3 ? this.pointer : null;
    this.lean.to = this.pointer ? (this.pointer.x / W - 0.5) * 2 : 0;
    const lean = this.lean.step(dt);
    this.layout?.cells.forEach((c, i) => {
      const k = [0, -1, 1, 2, 3, 4, 5, 6][i]!;
      if (k < 0) return;
      const spring = this.give[k]!;
      if (!near || open < 1) spring.to = 1;
      else {
        const dx = (near.x - (c.x + c.w / 2)) / (W * 0.15);
        const dy = (near.y - (c.y + c.h / 2)) / (c.h * 0.75);
        spring.to = 1 + 0.75 * Math.exp(-dx * dx - dy * dy);
      }
      spring.step(dt);
    });
    this.split.to = near && open >= 1 ? 0.5 + clamp((near.y - (m.y + m.h / 2)) / m.h, -0.6, 0.6) * -0.13 : 0.5;
    this.split.step(dt);

    // turning
    if (!this.drag) this.spin.step(dt);
    const breathe = Math.sin(now * 0.00062) * 0.075 * this.sway;
    const wall = span(scroll, WALL[0], WALL[1]);
    const go = smoother(span(wall, 0.06, 1));
    const inLetter = LETTER + (1 - open) * (LINE - LETTER) + breathe + lean * 0.1;
    const inScene = CAMPAIGN + TAU + breathe * 1.2 + lean * 0.12;
    const angle = mix(inLetter, inScene, go) + this.spin.x;
    // the top of the object leads and the foot follows: speed shows up as twist
    const speed = this.lastAngle === null || dt === 0 ? 0 : (angle - this.lastAngle) / dt;
    this.lastAngle = angle;
    this.bend.to = clamp(speed * 0.075, -0.5, 0.5) * (this.opened < 1 ? 0.5 : 1);
    const twist = this.bend.step(dt) + Math.sin(now * 0.00041 + 1) * 0.02 * this.sway;

    // the letters make room for exactly as much as the object needs
    const ext = extentAt(angle, twist);
    const need = (ext.max - ext.min) * m.size;
    const curve = mix(need, 2.72 * m.size, span(wall, 0, 0.2));
    const slotX = m.x + m.s + m.g;

    // stem to wall: first up and down, then across
    const reach = smooth(span(wall, 0, 0.3));
    const across = inOut(span(wall, 0.05, 1));
    const left = mix(m.x, 0, reach);
    const right = mix(m.x + m.s, W + 2, across);
    const stemH = m.tall ? m.h - m.g - m.low : m.h;
    const above = mix(m.y, 0, reach);
    const below = mix(H - (m.y + stemH), 0, reach);
    parts.wall.style.clipPath = `inset(${above.toFixed(1)}px ${(W - right).toFixed(1)}px ${below.toFixed(1)}px ${left.toFixed(1)}px)`;
    parts.wall.style.setProperty('--ink-left', `${1 - smooth(span(wall, 0.02, 0.3))}`);
    parts.wall.style.visibility = wall > 0 ? 'visible' : 'hidden';
    moveWall(wall > 0 ? Math.round(right * 10) / 10 : 0);

    // the object: standing in the B, or in front of the wall
    const tall = W / H < 0.86 || W < 700;
    // a pin stands 34 px above the metal, so that much stays free below the first line
    const from = this.heading + 24;
    const room = Math.max(120, this.headline - from);
    const fits = Math.min(W * 0.2, (room + 8) / 4.85);
    const scene = tall
      ? { x: W * 0.47, y: from + fits * 2.28 + Math.max(0, room - fits * 4.8) * 0.35, size: fits }
      : { x: W * (W / H > 1.5 ? 0.7 : 0.72), y: H * 0.51, size: Math.min(H * 0.2, W * 0.128) };
    const pose: Pose = {
      angle,
      twist,
      tilt: mix(0, lean * 0.02, go),
      x: mix(slotX - ext.min * m.size, scene.x, go),
      y: mix(m.cy, scene.y, go),
      size: mix(m.size, scene.size, go),
      shadow: mix(smooth(span(this.opened, 0.5, 1)), 1, go),
    };
    // on its way the object pushes the letters ahead of it, until the wall catches up
    this.layout = composeTitle(this.letters, {
      x: m.x, y: m.y, w: m.w, h: m.h, s: m.s, g: m.g, low: m.low, tall: m.tall,
      curve, open, give: this.give.map((g) => g.x), split: this.split.x,
      push: wall > 0 ? Math.max(right, pose.x + ext.max * pose.size) + m.g : 0,
    });
    this.layout.paths.forEach((d, i) => this.paths[i]!.setAttribute('d', d));
    this.paths[0]!.style.visibility = wall > 0 ? 'hidden' : '';

    const rig = mixRig(PAPER, COBALT, smooth(span(wall, 0.18, 0.74)));
    if (wall > 0 && wall < 1) {
      const fade = 1 - span(wall, 0.3, 0.7);
      pose.split = { x: right, shadow: { ...PAPER.shadow, alpha: PAPER.shadow.alpha * fade } };
      // the wall is not cobalt from the first moment, so neither is the shadow on it
      if (wall < 0.3) pose.shadow = pose.shadow! * (0.4 + 2 * wall);
    }
    this.ribbon.render(pose, rig);

    const half = Math.max(1.3 * pose.size, 60);
    const g = parts.grab.style;
    g.transform = `translate(${(pose.x - half).toFixed(0)}px, ${(pose.y - 2.3 * pose.size).toFixed(0)}px)`;
    g.width = `${(half * 2).toFixed(0)}px`;
    g.height = `${(4.9 * pose.size).toFixed(0)}px`;

    const on = scroll > WALL[1] - 0.05;
    if (on !== this.scene) {
      this.scene = on;
      this.events.onScene(on);
    }
    if (on)
      for (const pin of parts.pins) {
        const p = projectPoint(pin.at, pose);
        pin.el.style.transform = `translate(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px)`;
        pin.el.dataset.behind = p.z < -0.62 ? '' : 'no';
        // the open comment sits on whichever side of the pin has room
        pin.el.dataset.side = p.x > (tall ? W * 0.5 : W - 330) ? 'left' : 'right';
        pin.el.dataset.edge = p.y > H - 190 ? 'up' : 'down';
        if (tall) pin.el.style.setProperty('--room', `${Math.max(p.x > W * 0.5 ? p.x - 12 - m.x : W - m.x - p.x - 42, 110).toFixed(0)}px`);
        pin.el.style.setProperty('--drop', `${Math.max(-34, tall ? this.heading - p.y : -34).toFixed(0)}px`);
      }

    this.keepPace(now);
  };

  /** Give up resolution before giving up smoothness, and the live scene before giving a slideshow. */
  private keepPace(now: number) {
    const took = (now - this.before) / 1000;
    this.before = now;
    // more than that is a hidden tab or a page that was busy with something else
    if (took > 0.7 || 'buildfluxInsist' in globalThis) return;
    this.slow = took > 1 / 38 ? this.slow + took : Math.max(0, this.slow - took / 2);
    if (this.slow < 0.8) return;
    this.slow = 0;
    if (this.dpr > 1) {
      this.dpr = Math.max(1, this.dpr * 0.72);
      this.ribbon.resize(this.W, this.H, this.dpr);
    } else if (took > 1 / 15) this.events.onTooSlow();
  }

  dispose() {
    this.pause();
    this.off.abort();
    this.settle();
    this.io.disconnect();
    this.ribbon.dispose();
    moveWall(0);
  }
}

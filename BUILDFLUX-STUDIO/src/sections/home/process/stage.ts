import { mix, smooth, smoother, span } from '@/animations/math';
import { RibbonRenderer, type Pose } from '@/graphics/ribbon/renderer';
import { NIGHT, PAPER, mixRig } from '@/graphics/ribbon/rigs';

const RAD = Math.PI / 180;

/**
 * The sculpture being made, from the same data it is made from: its centre line, then seven tubes
 * spread from that line, then the material travelling along them. A pure function of progress.
 */
export interface Place {
  /** centre of the sculpture and one of its units, in CSS px */
  x: number;
  y: number;
  size: number;
}

export class ProcessStage {
  private W = 1;
  private H = 1;
  private place: Place = { x: 0, y: 0, size: 1 };
  private last = -1;

  static async create(host: HTMLElement) {
    const ribbon = new RibbonRenderer(host, innerWidth < 700 ? 'light' : 'high');
    try {
      return new ProcessStage(host, await ribbon.ready());
    } catch (e) {
      ribbon.dispose();
      throw e;
    }
  }
  private constructor(
    private host: HTMLElement,
    private ribbon: RibbonRenderer,
  ) {}

  resize(place: Place) {
    this.place = place;
    this.W = this.host.clientWidth;
    this.H = this.host.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(3.6e6 / (this.W * this.H)));
    this.ribbon.resize(this.W, this.H, dpr);
    this.last = -1;
  }

  /** p: 0 to 4, one unit per step */
  draw(p: number) {
    if (Math.abs(p - this.last) < 1e-4) return;
    this.last = p;
    const fan = smoother(span(p, 0.86, 1.5));
    const metal = smooth(span(p, 1.8, 2.5));
    const ink: [number, number, number] = [0.012, 0.012, 0.014];
    const clay: [number, number, number] = [0.8, 0.785, 0.755];
    const pose: Pose = {
      angle: mix(58, -20, smooth(span(p, 0, 0.95))) * RAD + mix(0, 44, smooth(span(p, 1, 1.9))) * RAD + mix(0, 338, smoother(span(p, 1.95, 3.1))) * RAD,
      twist: Math.sin(span(p, 1.95, 3.1) * Math.PI) * -0.3,
      tilt: 0,
      ...this.place,
      // the line has already begun when the section arrives
      grow: mix(0.3, 1, smooth(span(p, 0, 0.8))),
      spread: fan,
      radius: mix(0.34, 1, fan),
      tint: [mix(ink[0], clay[0], fan), mix(ink[1], clay[1], fan), mix(ink[2], clay[2], fan)],
      finish: mix(-0.02, 1.02, metal),
      shadow: fan * (1 - span(p, 1.6, 1.95)) * 1.5,
    };
    this.ribbon.render(pose, mixRig(PAPER, NIGHT, smooth(span(p, 1.7, 2.05))));
  }

  dispose() {
    this.ribbon.dispose();
  }
}

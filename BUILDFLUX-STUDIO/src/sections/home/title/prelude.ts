import { composeTitle, glyphs, type Glyphs, type TitleLayout } from '@/graphics/letterforms';
import { titleMetrics, type TitleMetrics } from './metrics';

/**
 * Runs in the page as soon as the title markup is parsed: draws the name for the real viewport, so
 * the first frame is already right. With motion it starts as lines; if the live stage has not taken
 * over after a while, or never does, it simply shows the finished title.
 */
export function prelude(
  G: Glyphs,
  compose: (g: Glyphs, o: Parameters<typeof composeTitle>[1]) => TitleLayout,
  metrics: (W: number, H: number, pad: number, nav: number, foot: number) => TitleMetrics,
) {
  const stage = document.querySelector<HTMLElement>('[data-title-stage]');
  if (!stage) return;
  const probe = (name: string) => {
    const e = document.createElement('i');
    e.style.cssText = `position:absolute;visibility:hidden;width:var(${name})`;
    stage.append(e);
    const v = e.offsetWidth;
    e.remove();
    return v;
  };
  const W = stage.clientWidth;
  const H = stage.clientHeight;
  const m = metrics(W, H, probe('--pad'), probe('--nav'), probe('--foot'));
  const draw = (open: number) => {
    const slot = open ? 2.72 * m.size : 0.98 * m.size;
    const t = compose(G, { x: m.x, y: m.y, w: m.w, h: m.h, s: m.s, g: m.g, low: m.low, curve: slot, tall: m.tall, open });
    const svg = stage.querySelector('svg')!;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.querySelectorAll('path').forEach((p, i) => p.setAttribute('d', t.paths[i]!));
    stage.style.setProperty('--sx', `${t.slot.x + 1.32 * m.size}`);
    stage.style.setProperty('--sy', `${m.cy}`);
    stage.style.setProperty('--size', `${m.size}`);
  };
  const moving = document.documentElement.dataset.motion === 'on' && scrollY < H * 0.5;
  draw(moving ? 0 : 1);
  if (!moving) return;
  stage.dataset.phase = 'lines';
  setTimeout(() => {
    if (stage.dataset.phase === 'lines') {
      draw(1);
      stage.dataset.phase = 'late';
    }
  }, 3000);
}

export const preludeSource = () => `(${prelude.toString()})((${glyphs.toString()})(),${composeTitle.toString()},${titleMetrics.toString()})`;

import { composeTitle, glyphs, type Glyphs, type TitleLayout } from '@/graphics/letterforms';
import { hasGraphics } from '@/graphics/ribbon/support';
import { titleMetrics, type TitleMetrics } from './metrics';

type Compose = (g: Glyphs, o: Parameters<typeof composeTitle>[1]) => TitleLayout;
type Metrics = (W: number, H: number, pad: number, nav: number, foot: number) => TitleMetrics;

/**
 * Draws the name for the stage as it is now: closed into lines (0) or open (1), and tells the
 * stylesheet where the still sculpture belongs.
 * Stringified into the page together with `prelude`, so both may only use their arguments.
 */
export function drawStage(stage: HTMLElement, open: 0 | 1, G: Glyphs, compose: Compose, metrics: Metrics) {
  const probe = (name: string) => {
    const e = document.createElement('i');
    e.style.cssText = `position:absolute;visibility:hidden;width:var(${name})`;
    stage.append(e);
    const v = e.offsetWidth;
    e.remove();
    return v;
  };
  const W = stage.clientWidth;
  // without motion the stage also holds the campaign scene; the name belongs to its first screen
  const H = Math.min(stage.clientHeight, Math.max(innerHeight, 520));
  const m = metrics(W, H, probe('--pad'), probe('--nav'), probe('--foot'));
  const t = compose(G, { x: m.x, y: m.y, w: m.w, h: m.h, s: m.s, g: m.g, low: m.low, curve: (open ? 2.72 : 0.98) * m.size, tall: m.tall, open });
  const svg = stage.querySelector('svg')!;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.querySelectorAll('path').forEach((p, i) => p.setAttribute('d', t.paths[i]!));
  stage.style.setProperty('--sx', `${t.slot.x + 1.32 * m.size}`);
  stage.style.setProperty('--sy', `${m.cy}`);
  stage.style.setProperty('--size', `${m.size}`);
}

/**
 * Runs in the page as soon as the title markup is parsed, so the first frame is already right for
 * this screen. With motion it starts as lines. The finished title is shown instead if this device
 * has no graphics card, which is found out right after the first paint, or if the live stage has not
 * taken over after a while.
 */
export function prelude(draw: typeof drawStage, G: Glyphs, compose: Compose, metrics: Metrics, able: typeof hasGraphics) {
  const stage = document.querySelector<HTMLElement>('[data-title-stage]');
  if (!stage) return;
  const moving = document.documentElement.dataset.motion === 'on' && scrollY < innerHeight * 0.5;
  stage.dataset.phase = moving ? 'lines' : 'still';
  draw(stage, moving ? 0 : 1, G, compose, metrics);
  if (!moving) return;
  const finish = () => {
    if (stage.dataset.phase !== 'lines') return;
    stage.dataset.phase = 'still';
    draw(stage, 1, G, compose, metrics);
  };
  stage.addEventListener('finish', finish);
  setTimeout(finish, 3000);
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (stage.dataset.webgl || able()) return;
      document.documentElement.dataset.webgl = stage.dataset.webgl = 'off';
      finish();
    }),
  );
}

export const preludeSource = () =>
  `(${prelude.toString()})(${drawStage.toString()},(${glyphs.toString()})(),${composeTitle.toString()},${titleMetrics.toString()},${hasGraphics.toString()})`;

/** The same drawing from the running application. */
export const drawTitle = (stage: HTMLElement, open: 0 | 1) => drawStage(stage, open, glyphs(), composeTitle, titleMetrics);

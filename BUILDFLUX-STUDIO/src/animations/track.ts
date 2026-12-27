import { clamp } from './math';
import { onResize } from './resize';

/**
 * A pinned scene. `draw` gets how far the window has moved through the track (0 to 1) and where the
 * track is, once per frame while the page moves and whenever sizes change. Scenes that are more than
 * a window away are left alone.
 */
export function onTrack(track: HTMLElement, draw: (progress: number, box: DOMRect) => void) {
  let frame = 0;
  const run = () => {
    frame = 0;
    const box = track.getBoundingClientRect();
    if (!box.height || box.bottom < -innerHeight || box.top > innerHeight * 2) return;
    draw(clamp(-box.top / Math.max(1, box.height - innerHeight)), box);
  };
  /** draw again in the next frame */
  const update = () => {
    frame ||= requestAnimationFrame(run);
  };
  addEventListener('scroll', update, { passive: true });
  // the body also changes when something above the track gets another height
  const settle = [onResize(track, update), onResize(document.body, update)];
  const stop = () => {
    cancelAnimationFrame(frame);
    removeEventListener('scroll', update);
    settle.forEach((s) => s());
  };
  return { update, stop };
}

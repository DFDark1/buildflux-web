import { graphics } from '@/graphics/ribbon/support';
import type { Keyboard } from './stage';

/** What a place on the page wants to see. Everything but `t` changes the film's own camera. */
export interface View {
  /** the moment of the film, in seconds */
  t: number;
  /** moves the picture up, in half windows */
  lift?: number;
  /** turned round the board and raised, in degrees */
  az?: number;
  el?: number;
  /** nearer (below 1) or further away */
  dist?: number;
  /** takes the board from the side, where the film leaves room for a headline, to the middle: 0 to 1 */
  centre?: number;
  /** fills wide windows like a picture with object-fit: cover */
  cover?: boolean;
}

export interface OnPage {
  want(view: View): void;
  repaint(edition: number): void;
  readonly keyboard: Keyboard | undefined;
  stop(): void;
}

/**
 * Gives an element the live keyboard while it is on screen. The program and the model (about half a
 * megabyte) are fetched when the element comes within a window or two. Until then, on devices without
 * a graphics card and for visitors who want to save data, the pictures below stay. `data-live` on the element says which it is.
 */
export function keyboardIn(
  el: HTMLElement,
  first: View,
  { near = '160% 0px', onFrame, onGone }: { near?: string; onFrame?: (t: number, edition: number) => void; onGone?: () => void } = {},
): OnPage | null {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData || !graphics()) return null;
  let view = first;
  let keyboard: Keyboard | undefined;
  let hide: (() => void) | undefined;
  let visible = false;
  let over = false;
  const place = { el, view, onFrame, onTooSlow: () => giveUp() };

  const settle = () => {
    if (!keyboard || over || visible === Boolean(hide)) return;
    if (visible) hide = keyboard.show(place);
    else {
      hide!();
      hide = undefined;
    }
  };
  const close = new IntersectionObserver(
    ([e]) => {
      if (!e!.isIntersecting) return;
      close.disconnect();
      import('./stage')
        .then(({ Keyboard }) => Keyboard.get())
        .then((k) => {
          keyboard = k;
          settle();
        }, giveUp);
    },
    { rootMargin: near },
  );
  // a little early, so the first picture is there when the element is
  const seen = new IntersectionObserver(
    ([e]) => {
      visible = e!.isIntersecting;
      settle();
    },
    { rootMargin: '20% 0px' },
  );
  close.observe(el);
  seen.observe(el);

  const over_ = (e: PointerEvent) => e.pointerType === 'mouse' && keyboard?.touch('mouse over', hide && e);
  const down = (e: PointerEvent) => hide && keyboard?.touch(`pointer ${e.pointerId}`, e);
  const move = (e: PointerEvent) => (e.buttons ? down(e) : over_(e));
  const up = (e: PointerEvent) => keyboard?.touch(`pointer ${e.pointerId}`);
  const leave = () => keyboard?.touch('mouse over');
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, up);

  function stop() {
    over = true;
    close.disconnect();
    seen.disconnect();
    hide?.();
    hide = undefined;
    el.removeEventListener('pointerdown', down);
    el.removeEventListener('pointermove', move);
    el.removeEventListener('pointerleave', leave);
    for (const end of ['pointerup', 'pointercancel'] as const) removeEventListener(end, up);
  }
  function giveUp() {
    if (over) return;
    stop();
    delete el.dataset.live;
    onGone?.();
  }

  return {
    want(v) {
      view = place.view = v;
    },
    repaint: (edition) => keyboard?.repaint(edition),
    get keyboard() {
      return hide && keyboard;
    },
    stop,
  };
}

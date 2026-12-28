import { graphics } from '@/graphics/ribbon/support';
import type { Look } from './looks';
import type { Keyboard, Place } from './stage';

/** What a place on the page wants to see. Everything but `t` changes the film's own camera. */
export interface View {
  /** the moment of the film, in seconds */
  t: number;
  /** go there at once instead of gliding */
  exact?: boolean;
  /** moves the picture up, in half windows */
  lift?: number;
  /** moves the picture to the left, as a share of the window's height */
  side?: number;
  /** the same as a share of the window's width, so a still that covers its frame can follow */
  rise?: number;
  /** turned round the board and raised, in degrees */
  az?: number;
  el?: number;
  /** nearer (below 1) or further away */
  dist?: number;
  /** takes the board from the side, where the film leaves room for a headline, to the middle: 0 to 1 */
  centre?: number;
  /** wide windows always show the whole width, like a picture as wide as the window */
  cover?: boolean;
  /** enlarges the finished picture round the middle of the window */
  zoom?: number;
  /** tall windows show the whole height of the phone view instead of its whole width: 0 to 1 */
  tall?: number;
}

export interface OnPage {
  want(view: View): void;
  /** 0 Obsidian, 1 Chalk, 2 Cobalt */
  repaint(edition: number): void;
  /** colours of its own instead of an edition */
  wear(look: Look): void;
  /** the picture as a file, this many pixels wide, or nothing if the live keyboard is not here */
  photo(width: number): Promise<Blob | null>;
  /** presses or releases a key of the board, by its name in the model */
  strike(id: string, down: boolean): void;
  stop(): void;
}

interface Options {
  /** how far away the element may be when loading starts */
  near?: string;
  /** the live keyboard has come to this place, or gone to another one */
  onLive?: (live: boolean) => void;
  onKey?: (id: string) => void;
  /** too slow, or it could not be loaded: the pictures stay */
  onGone?: () => void;
  /** the visitor drags: by how many pixels since the last call. Without this, a drag plays across the keys */
  onDrag?: (dx: number, dy: number) => void;
}
/** from this many pixels on it is a drag, and no longer a press of a key */
const DRAG = 6;

/**
 * Gives an element the live keyboard while it is the one that can be seen best. The program and the
 * model (about half a megabyte) are fetched when the element comes near. Until then, on devices
 * without a graphics card and for visitors who want to save data, the pictures below stay.
 * `data-live` on the element says which it is.
 */
export function keyboardIn(el: HTMLElement, first: View, { near = '120% 0px', onLive, onKey, onGone, onDrag }: Options = {}): OnPage | null {
  const { connection } = navigator as Navigator & { connection?: { saveData?: boolean } };
  if (connection?.saveData || !graphics()) return null;
  let keyboard: Keyboard | undefined;
  let pixels = 0;
  let over = false;
  const place: Place = { el, view: first, edition: 0, onLive, onKey, onTooSlow: () => giveUp() };
  const here = () => el.dataset.live !== undefined;

  const close = new IntersectionObserver(
    ([e]) => {
      if (!e!.isIntersecting) return;
      close.disconnect();
      import('./stage')
        .then(({ Keyboard }) => Keyboard.get())
        .then((k) => {
          if (over) return;
          keyboard = k;
          k.see(place, pixels);
        }, giveUp);
    },
    { rootMargin: near },
  );
  const seen = new IntersectionObserver(
    ([e]) => {
      pixels = e!.intersectionRect.width * e!.intersectionRect.height;
      keyboard?.see(place, pixels);
    },
    { threshold: Array.from({ length: 21 }, (_, i) => i / 20) },
  );
  close.observe(el);
  seen.observe(el);

  const press = (e: PointerEvent) => here() && keyboard?.touch(`pointer ${e.pointerId}`, e);
  let grip: { id: number; x: number; y: number; dragging: boolean } | undefined;
  const down = (e: PointerEvent) => {
    if (onDrag && here()) grip = { id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false };
    press(e);
  };
  const move = (e: PointerEvent) => {
    if (grip?.id === e.pointerId) {
      const [dx, dy] = [e.clientX - grip.x, e.clientY - grip.y];
      if (!grip.dragging) {
        if (Math.hypot(dx, dy) < DRAG) return;
        grip.dragging = true;
        el.setPointerCapture(e.pointerId);
        keyboard?.touch('mouse over');
        keyboard?.touch(`pointer ${e.pointerId}`);
      }
      [grip.x, grip.y] = [e.clientX, e.clientY];
      onDrag!(dx, dy);
    } else if (e.buttons) press(e);
    else if (e.pointerType === 'mouse' && here()) keyboard?.touch('mouse over', e);
  };
  const up = (e: PointerEvent) => {
    if (grip?.id === e.pointerId) grip = undefined;
    keyboard?.touch(`pointer ${e.pointerId}`);
  };
  const leave = () => keyboard?.touch('mouse over');
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointermove', move);
  el.addEventListener('pointerleave', leave);
  for (const end of ['pointerup', 'pointercancel'] as const) addEventListener(end, up);

  function stop() {
    over = true;
    close.disconnect();
    seen.disconnect();
    keyboard?.leave(place);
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
    want: (v) => (place.view = v),
    repaint: (edition) => (place.edition = edition),
    wear: (look) => (place.look = look),
    photo: async (width) => (here() && keyboard ? keyboard.photo(width) : null),
    strike: (id, down) => keyboard?.strike(id, down),
    stop,
  };
}

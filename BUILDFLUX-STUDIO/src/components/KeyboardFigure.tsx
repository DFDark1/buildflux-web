'use client';

import { useEffect, useRef, useState } from 'react';
import { onTick } from '@/animations/ticker';
import { Button } from '@/components/Button';
import { Picture } from '@/components/Picture';
import { figures, moments, type FilmMoment } from '@/content/vanta';
import { keyboardIn, type OnPage, type View } from '@/graphics/k75/place';
import { NARROW_FIGURE, figureView } from '@/graphics/k75/views';
import { useMotion } from '@/hooks/useMotion';
import styles from './KeyboardFigure.module.css';

const PHONE = `(max-width: ${NARROW_FIGURE - 1}px)`;
/** what each of them is about: a wide picture, and an upright one for phones, in which the product is whole as well */
const ABOUT: Record<FilmMoment, [string, string]> = {
  light: ['vanta/hero', 'vanta/from-light-tall'],
  switch: ['vanta/switch', 'vanta/switch-tall'],
  inside: ['vanta/inside', 'vanta/inside-tall'],
};

/**
 * One of VANTA's animations in a picture. It plays once, when most of the picture is on screen, and
 * stays at its end. The buttons play it again, or take it back. The page itself does not move.
 * Without motion or a graphics card there are rendered pictures instead.
 */
export function KeyboardFigure({ show, fade = false, first = false }: { show: FilmMoment; /** begin black at the top, on black ground */ fade?: boolean; /** the visitor sees it first, so its picture is fetched first */ first?: boolean }) {
  const frame = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const keyboard = useRef<OnPage | null>(null);
  const go = useRef<(forward: boolean, fromStart?: boolean) => void>(() => {});
  const motion = useMotion();
  /** pictures instead of live 3D */
  const [still, setStill] = useState(false);
  const [open, setOpen] = useState(false);
  const m = moments[show];
  /** the first picture of a page is never dark: its animation waits for the button */
  const waits = show === 'light';

  useEffect(() => {
    if (!motion) return;
    const view = (t: number): View => ({ ...figureView(show, innerWidth < NARROW_FIGURE, t), exact: true });
    let t: number = waits ? m.to : m.from;
    let to = t;
    let speed = 0;
    let started = waits;
    let live = false;
    let near = false;
    let stop: (() => void) | undefined;
    const run = () => {
      stop ??= onTick((_, dt) => {
        t = speed > 0 ? Math.min(to, t + speed * dt) : Math.max(to, t + speed * dt);
        page?.want(view(t));
        if (t !== to) return;
        stop?.();
        stop = undefined;
      });
    };
    go.current = (forward, fromStart = false) => {
      if (fromStart) t = m.from;
      to = forward ? m.to : m.from;
      // the way back is quicker
      speed = ((m.to - m.from) / Math.max(0.1, m.seconds)) * (forward ? 1 : -1.6);
      setOpen(forward);
      if (t !== to) run();
    };
    const begin = () => {
      if (started || !live || !near) return;
      started = true;
      go.current(true);
    };
    const page = keyboardIn(host.current!, view(t), {
      onLive: (on) => {
        live = on;
        begin();
      },
      onGone: () => setStill(true),
    });
    keyboard.current = page;
    setStill(!page);
    if (!page) return;
    const seen = new IntersectionObserver(
      ([e]) => {
        near = e!.isIntersecting;
        begin();
      },
      { threshold: 0.55 },
    );
    seen.observe(frame.current!);
    const turned = () => page.want(view(t));
    addEventListener('resize', turned);
    return () => {
      seen.disconnect();
      stop?.();
      removeEventListener('resize', turned);
      page.stop();
      keyboard.current = null;
      go.current = () => {};
    };
  }, [motion, show, m, waits]);

  const pictures = !motion || still;
  const press = (down: boolean) => keyboard.current?.strike('K', down);
  const alt = figures[show].alt;
  const layer = (which: string) => `${styles.picture} ${which}`;

  return (
    <div className={styles.figure} data-scheme="dark" data-pictures={pictures || undefined} data-fade={fade || undefined}>
      <div ref={frame} className={styles.frame}>
        {/* where the animation begins, until the live keyboard is here */}
        {waits ? <Picture src="vanta/from-light" tall="vanta/from-light-tall" tallQuery={PHONE} alt="" first className={layer(styles.from!)} /> : <Picture src={`vanta/from-${show}`} tall={`vanta/from-${show}-tall`} tallQuery={PHONE} alt="" first={first} className={layer(styles.from!)} />}
        {/* and what it is about, where there is no live keyboard */}
        <Picture src={ABOUT[show][0]} tall={ABOUT[show][1]} tallQuery={PHONE} alt={alt} className={layer(styles.to!)} style={{ opacity: show !== 'inside' || open ? 1 : 0 }} />
        <div ref={host} className={styles.canvas} role="img" aria-label={alt} />
      </div>
      <div className={styles.controls}>
        {show === 'light' && !pictures && <Button onClick={() => go.current(true, true)}>{figures.light.play}</Button>}
        {show === 'inside' && <Button onClick={() => (pictures ? setOpen(!open) : go.current(!open))}>{open ? figures.inside.close : figures.inside.open}</Button>}
        {show === 'switch' && !pictures && (
          <>
            <Button
              className={styles.press}
              onPointerDown={() => press(true)}
              onPointerUp={() => press(false)}
              onPointerLeave={() => press(false)}
              onPointerCancel={() => press(false)}
              onKeyDown={(e) => (e.key === ' ' || e.key === 'Enter') && press(true)}
              onKeyUp={() => press(false)}
              onBlur={() => press(false)}
            >
              {figures.switch.press}
            </Button>
            <Button onClick={() => go.current(true, true)}>{figures.switch.play}</Button>
          </>
        )}
      </div>
    </div>
  );
}

'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { onResize } from '@/animations/resize';
import { keyboardIn, type View } from '@/graphics/k75/place';
import { HERO_TALL, HERO_WIDE, heroWidth } from '@/graphics/k75/views';
import { useMotion } from '@/hooks/useMotion';
import styles from './Hero.module.css';

const NAME = 'BUILDFLUX';
/** milliseconds between two letters, and how long a key stays down */
const PACE = 125;
const DOWN = 90;

/** the same switch as in the stylesheet */
const look = (el: HTMLElement): View => {
  if (matchMedia('(max-aspect-ratio: 86/100), (max-width: 699px)').matches) return HERO_TALL;
  return { ...HERO_WIDE, zoom: HERO_WIDE.zoom * heroWidth(el.clientWidth / el.clientHeight) };
};

/**
 * As soon as the live keyboard is there it types the studio's name, and every letter lights up on
 * the wall as its key goes down. After that it belongs to the visitor: typed or tapped letters that
 * are part of the name flash on the wall.
 */
export function HeroLive({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const motion = useMotion();

  useEffect(() => {
    const el = root.current!;
    const letters = (i: number) => el.querySelectorAll<SVGPathElement>(`[data-letter="${i}"]`);
    const light = (i: number) => letters(i).forEach((p) => (p.dataset.lit = ''));
    const all = () => [...NAME].forEach((_, i) => light(i));
    if (!motion) return all();

    const timers: number[] = [];
    const later = (ms: number, fn: () => void) => timers.push(window.setTimeout(fn, ms));
    let typed = false;
    const type = () => {
      typed = true;
      [...NAME].forEach((c, i) => {
        later(350 + i * PACE, () => {
          keyboard?.strike(c, true);
          light(i);
        });
        later(350 + i * PACE + DOWN, () => keyboard?.strike(c, false));
      });
    };
    const flash = (id: string) =>
      [...NAME].forEach((c, i) => {
        if (c !== id) return;
        letters(i).forEach((p) => {
          p.dataset.hit = '';
          later(110, () => delete p.dataset.hit);
        });
      });
    const keyboard = keyboardIn(host.current!, look(host.current!), { onLive: (on) => on && !typed && type(), onKey: flash, onGone: all });
    if (!keyboard) return all();
    // on a slow connection nobody should have to wait for the name
    later(2600, () => typed || all());
    const settle = onResize(host.current!, () => keyboard.want(look(host.current!)));
    return () => {
      settle();
      timers.forEach(clearTimeout);
      keyboard.stop();
      all();
    };
  }, [motion]);

  return (
    <div ref={root}>
      <div ref={host} className={styles.canvas} aria-hidden="true" />
      {children}
    </div>
  );
}

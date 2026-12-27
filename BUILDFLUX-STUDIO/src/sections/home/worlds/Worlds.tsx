'use client';

import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { clamp, smooth, span } from '@/animations/math';
import { onResize } from '@/animations/resize';
import { Ident } from '@/components/Ident';
import { Picture } from '@/components/Picture';
import { worlds } from '@/content/worlds';
import { useMotion } from '@/hooks/useMotion';
import styles from './Worlds.module.css';

const N = worlds.length;
/** share of each step during which a world simply stands open */
const REST = 0.42;

/** Scroll position (0 to 1) to a position among the worlds (0 to N - 1), with a rest at each. */
export function place(p: number): number {
  const x = clamp(p) * (N - 1);
  const i = Math.min(Math.floor(x), N - 2);
  return i + smooth(span(x - i, REST / 2, 1 - REST / 2));
}

/**
 * All worlds share one screen. The open one takes what the others give up; a closed one is a sliver
 * of its own picture. Pictures are cropped differently, never scaled.
 */
export function Worlds() {
  const track = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const [active, setActive] = useState(0);
  const motion = useMotion();

  useEffect(() => {
    if (!motion) return;
    const el = strip.current!;
    const rail = track.current!;
    const items = [...el.children] as HTMLElement[];
    const insides = items.map((i) => i.querySelector<HTMLElement>('[data-inside]')!);
    let W = 0;
    let H = 0;
    let top = 0;
    let range = 1;
    let frame = 0;
    let seen = true;

    const draw = () => {
      frame = 0;
      const at = place((scrollY - top) / range);
      const column = W < 700 || W / H < 0.95;
      const long = column ? H : W;
      const closed = column ? 46 : clamp(W * 0.052, 48, 84);
      const weights = items.map((_, i) => smooth(Math.max(0, 1 - Math.abs(i - at))));
      const sum = weights.reduce((a, b) => a + b, 0);
      let from = 0;
      items.forEach((item, i) => {
        const size = closed + ((long - closed * N) * weights[i]!) / sum;
        const to = from + size;
        const a = i === 0 ? 0 : from;
        const b = i === N - 1 ? 0 : long - to;
        item.style.clipPath = column ? `inset(${a.toFixed(1)}px 0 ${b.toFixed(1)}px 0)` : `inset(0 ${b.toFixed(1)}px 0 ${a.toFixed(1)}px)`;
        const shift = (from + size / 2 - long / 2).toFixed(1);
        insides[i]!.style.transform = column ? `translate3d(0, ${shift}px, 0)` : `translate3d(${shift}px, 0, 0)`;
        item.style.setProperty('--from', `${from.toFixed(1)}px`);
        from = to;
      });
      setActive(Math.round(at));
    };
    const ask = () => {
      if (seen) frame ||= requestAnimationFrame(draw);
    };
    const measure = () => {
      W = el.clientWidth;
      H = el.clientHeight;
      top = rail.getBoundingClientRect().top + scrollY - (innerHeight - H);
      range = Math.max(1, rail.offsetHeight - H);
      ask();
    };
    // the second one notices when something above has changed its height
    const settle = [onResize(el, measure), onResize(document.body, () => el.isConnected && measure())];
    const io = new IntersectionObserver(([e]) => {
      seen = e!.isIntersecting;
      ask();
    }, { rootMargin: '20% 0px' });
    io.observe(rail);
    addEventListener('scroll', ask, { passive: true });
    measure();
    return () => {
      cancelAnimationFrame(frame);
      settle.forEach((stop) => stop());
      io.disconnect();
      removeEventListener('scroll', ask);
      items.forEach((i) => (i.style.clipPath = ''));
      insides.forEach((i) => (i.style.transform = ''));
    };
  }, [motion]);

  const go = useCallback((i: number) => {
    const t = track.current!;
    const H = strip.current!.clientHeight;
    const y = t.getBoundingClientRect().top + scrollY - (innerHeight - H) + ((t.offsetHeight - H) * i) / (N - 1);
    scrollTo({ top: y, behavior: 'smooth' });
  }, []);

  return (
    <section className={styles.section} data-scheme="light" aria-labelledby="worlds-title">
      <h2 id="worlds-title" className={`wide ${styles.title}`}>
        <span>MARGIN needed</span> <span>work to review.</span> <span>So we made that too.</span>
      </h2>
      <div ref={track} className={styles.track} data-clear>
        <ul ref={strip} className={styles.strip}>
          {worlds.map((w, i) => (
            <li
              key={w.id}
              className={styles.world}
              data-on={active === i || undefined}
              style={{ '--ground': w.ground, '--on': w.ink } as CSSProperties}
            >
              <div data-inside className={styles.inside}>
                {w.live ? (
                  <Ident className={styles.ident} />
                ) : (
                  <Picture src={w.wide!} tall={w.tall} tallQuery="(max-aspect-ratio: 95/100), (max-width: 699px)" alt={w.alt!} className={styles.picture} />
                )}
              </div>
              <button type="button" className={styles.tab} onClick={() => go(i)} aria-label={`Show ${w.name}, ${w.what.toLowerCase()}`} tabIndex={active === i ? -1 : 0}>
                <span>{w.name}</span>
              </button>
              <div className={styles.caption}>
                <h3>
                  {w.name}
                  <span>{w.what}</span>
                </h3>
                <p>{w.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

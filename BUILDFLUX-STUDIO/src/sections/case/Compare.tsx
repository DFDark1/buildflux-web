'use client';

import { useEffect, useRef, useState } from 'react';
import { Spring, clamp } from '@/animations/math';
import { onTick } from '@/animations/ticker';
import { Picture, mediaEntry } from '@/components/Picture';
import type { Art } from '@/content/types';
import { useMotion } from '@/hooks/useMotion';
import styles from './Compare.module.css';

const SIZES = '(min-width: 1000px) min(97vw, 1560px), 120vw';

/** Two pictures and a line between them. The line is a slider: it can be dragged, tapped or driven from the keyboard. */
export function Compare({ before, after, labels, caption, ground }: { before: Art; after: Art; labels: [string, string]; caption?: string; ground?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const touched = useRef(false);
  const [value, setValue] = useState(50);
  const motion = useMotion();

  const put = (v: number) => box.current?.style.setProperty('--at', v.toFixed(2));

  // the line arrives from the edge the first time the pictures are seen
  useEffect(() => {
    if (!motion) return;
    const el = box.current!;
    let stop: (() => void) | null = null;
    put(100);
    const io = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return;
      io.disconnect();
      const s = new Spring(100, 46, 26, 8.4);
      stop = onTick((_, dt) => {
        if (touched.current) return stop?.();
        s.step(dt);
        put(s.x);
        if (s.still) {
          setValue(46);
          stop?.();
        }
      });
    }, { threshold: 0.45 });
    io.observe(el);
    return () => {
      io.disconnect();
      stop?.();
    };
  }, [motion]);

  const set = (v: number) => {
    touched.current = true;
    const c = clamp(v, 0, 100);
    setValue(c);
    put(c);
  };
  const follow = (e: React.PointerEvent) => {
    const r = box.current!.getBoundingClientRect();
    set(((e.clientX - r.left) / r.width) * 100);
  };

  return (
    <figure className={`${styles.compare} ${ground ? styles.panel : ''}`} style={{ '--ratio': mediaEntry(before.src).w / mediaEntry(before.src).h, '--panel': ground } as React.CSSProperties} data-after-text>
      <div className={styles.ground}>
        <div
          ref={box}
          className={styles.box}
          style={{ '--at': 50 } as React.CSSProperties}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            input.current?.focus({ preventScroll: true });
            follow(e);
          }}
          onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && follow(e)}
        >
          <Picture sizes={SIZES} src={after.src} alt={after.alt} className={styles.layer} />
          <Picture sizes={SIZES} src={before.src} alt={before.alt} className={`${styles.layer} ${styles.before}`} />
          <span className={`${styles.label} ${styles.left}`}>{labels[0]}</span>
          <span className={`${styles.label} ${styles.right}`}>{labels[1]}</span>
          <span className={styles.line} aria-hidden="true">
            <svg viewBox="0 0 40 20">
              <path d="m12 4-6 6 6 6M28 4l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="2.4" />
            </svg>
          </span>
          <input
            ref={input}
            type="range"
            min={0}
            max={100}
            step={1}
            value={Math.round(value)}
            onChange={(e) => set(+e.target.value)}
            aria-label={`Compare ${labels[0]} and ${labels[1]}`}
            aria-valuetext={`${Math.round(value)}% ${labels[0]}, ${100 - Math.round(value)}% ${labels[1]}`}
          />
        </div>
      </div>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

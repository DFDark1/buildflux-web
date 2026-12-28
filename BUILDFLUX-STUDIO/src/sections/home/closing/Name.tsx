'use client';

import { useEffect, useRef } from 'react';
import { Spring } from '@/animations/math';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { composeLine, glyphs } from '@/graphics/letterforms';
import { useMotion } from '@/hooks/useMotion';
import styles from './Closing.module.css';

const G = glyphs();

/** stroke and gap for a given box: lighter on wide pages, where the letters are large */
function weights(w: number, h: number) {
  const s = Math.min(w * 0.0225, h * 0.13);
  return { s, g: s * 0.42 };
}

const still = composeLine(G, { w: 1368, h: 330, ...weights(1368, 330), open: 1 });

/** The name across the whole page. Letters near the pointer widen a little and the others give way. */
export function Name() {
  const ref = useRef<SVGSVGElement>(null);
  const motion = useMotion();

  useEffect(() => {
    const svg = ref.current!;
    const paths = [...svg.querySelectorAll('path')];
    const give = Array.from({ length: 8 }, () => new Spring(1, 1, 120, 16));
    let W = 0;
    let H = 0;
    let pointer: number | null = null;
    let cells: ReturnType<typeof composeLine> = [];
    let stop: (() => void) | null = null;
    let dirty = true;

    const draw = () => {
      cells = composeLine(G, { w: W, h: H, ...weights(W, H), open: 1, give: give.map((s) => s.x) });
      cells.forEach((c, i) => {
        paths[i]!.setAttribute('d', c.d);
        paths[i]!.setAttribute('transform', `translate(${c.x.toFixed(2)} 0)`);
      });
    };
    const tick = (_: number, dt: number) => {
      const order = [1, 2, 4, 5, 6, 7, 8, 9]; // cell index of each spring
      give.forEach((s, k) => {
        const c = cells[order[k]!];
        if (!c) return;
        const d = pointer === null ? Infinity : (pointer - (c.x + c.w / 2)) / (W * 0.11);
        s.to = 1 + 0.6 * Math.exp(-d * d);
      });
      const moving = dirty || give.some((s) => !s.still);
      if (!moving) return;
      give.forEach((s) => s.step(dt));
      dirty = false;
      draw();
    };
    const settle = onResize(svg, () => {
      W = svg.clientWidth;
      H = svg.clientHeight;
      svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      dirty = true;
      draw();
    });
    if (!motion) return settle;

    const io = new IntersectionObserver(([e]) => {
      stop?.();
      stop = e!.isIntersecting ? onTick(tick) : null;
    }, { rootMargin: '10% 0px' });
    io.observe(svg);
    const move = (e: PointerEvent) => {
      const r = svg.getBoundingClientRect();
      pointer = e.pointerType === 'mouse' && e.clientY > r.top - r.height * 0.35 ? e.clientX - r.left : null;
    };
    const leave = () => (pointer = null);
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      stop?.();
      settle();
      io.disconnect();
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [motion]);

  return (
    <svg ref={ref} className={styles.name} viewBox="0 0 1368 330" preserveAspectRatio="none" aria-hidden="true">
      {still.map((c, i) => (
        <path key={i} d={c.d} transform={`translate(${c.x.toFixed(2)} 0)`} data-curve={c.curve || undefined} />
      ))}
    </svg>
  );
}

'use client';

import { useEffect, useRef } from 'react';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { useMotion } from '@/hooks/useMotion';
import styles from './Lost.module.css';

const n = (v: number) => v.toFixed(1);

/** 4 and 0 in the manner of the wordmark: constant stroke, any width. */
function four(w: number, h: number, s: number) {
  const y = h * 0.62;
  const t = s * 0.93;
  return `M0 0H${n(s)}V${n(y)}H${n(w - s)}V0H${n(w)}V${n(h)}H${n(w - s)}V${n(y + t)}H0Z`;
}
function zero(w: number, h: number, s: number) {
  const R = Math.min(w / 2, h / 2);
  const outer = `M${n(R)} 0H${n(w - R)}A${n(R)} ${n(R)} 0 0 1 ${n(w)} ${n(R)}V${n(h - R)}A${n(R)} ${n(R)} 0 0 1 ${n(w - R)} ${n(h)}H${n(R)}A${n(R)} ${n(R)} 0 0 1 0 ${n(h - R)}V${n(R)}A${n(R)} ${n(R)} 0 0 1 ${n(R)} 0Z`;
  if (w <= 2 * s + 1) return outer;
  const r = Math.max(R - s, 0.1);
  const t = s * 0.93;
  const ry = Math.max(R - t, 0.1);
  return `${outer}M${n(s + r)} ${n(t)}A${n(r)} ${n(ry)} 0 0 0 ${n(s)} ${n(t + ry)}V${n(h - t - ry)}A${n(r)} ${n(ry)} 0 0 0 ${n(s + r)} ${n(h - t)}H${n(w - s - r)}A${n(r)} ${n(ry)} 0 0 0 ${n(w - s)} ${n(h - t - ry)}V${n(t + ry)}A${n(r)} ${n(ry)} 0 0 0 ${n(w - s - r)} ${n(t)}Z`;
}
function compose(w: number, h: number, turn: number) {
  const s = Math.min(w * 0.062, h * 0.15);
  const g = s * 0.4;
  const full = (w - 2 * g) / 3;
  const mid = s + (full * 1.16 - s) * Math.abs(Math.cos(turn));
  const side = (w - 2 * g - mid) / 2;
  return [
    { d: four(side, h, s), x: 0 },
    { d: zero(mid, h, s), x: side + g },
    { d: four(side, h, s), x: side + mid + 2 * g },
  ];
}
const still = compose(1368, 420, 0);

/** The zero turns once like a coin, and the fours make room. Then it rests. */
export function Lost() {
  const ref = useRef<SVGSVGElement>(null);
  const motion = useMotion();
  useEffect(() => {
    const svg = ref.current!;
    const paths = svg.querySelectorAll('path');
    const draw = (turn: number) => {
      const w = svg.clientWidth;
      const h = svg.clientHeight;
      if (!w || !h) return;
      svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      compose(w, h, turn).forEach((c, i) => {
        paths[i]!.setAttribute('d', c.d);
        paths[i]!.setAttribute('transform', `translate(${n(c.x)} 0)`);
      });
    };
    let turn = motion ? 0 : Math.PI;
    const settle = onResize(svg, () => draw(turn));
    if (!motion) return settle;
    const from = performance.now();
    const stop = onTick((now) => {
      const t = Math.min(1, Math.max(0, now - from) / 2600);
      turn = Math.PI * t * t * (3 - 2 * t);
      draw(turn);
      if (t === 1) stop();
    });
    return () => {
      settle();
      stop();
    };
  }, [motion]);
  return (
    <svg ref={ref} className={styles.figure} viewBox="0 0 1368 420" preserveAspectRatio="none" aria-hidden="true">
      {still.map((c, i) => (
        <path key={i} d={c.d} transform={`translate(${n(c.x)} 0)`} fillRule="evenodd" />
      ))}
    </svg>
  );
}

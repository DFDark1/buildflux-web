'use client';

import { useEffect, useRef } from 'react';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { drawStudio08 } from '@/graphics/studio08';
import { useMotion } from '@/hooks/useMotion';

/**
 * The STUDIO 08 ident, drawn live. It runs once when it is `on`, and again when somebody points at
 * it. In between it rests: nothing on this site moves by itself for more than five seconds.
 */
export function Ident({ className, on, seconds = 4.6 }: { className?: string; on: boolean; seconds?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const play = useRef(() => {});
  const motion = useMotion();

  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let stop: (() => void) | null = null;
    let size = 0;
    const draw = (time: number) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);
      drawStudio08(ctx, size, time);
    };
    const settle = onResize(canvas, () => {
      const px = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
      if (px === size) return;
      size = canvas.width = canvas.height = px;
      draw(1);
    });
    play.current = () => {
      if (!motion || stop || !size) return;
      let begun = 0;
      stop = onTick((now) => {
        begun ||= now;
        const time = Math.min(1, (now - begun) / 1000 / seconds);
        draw(time);
        if (time < 1) return;
        stop?.();
        stop = null;
      });
    };
    return () => {
      play.current = () => {};
      stop?.();
      settle();
    };
  }, [motion, seconds]);

  useEffect(() => {
    if (on) play.current();
  }, [on]);

  return <canvas ref={ref} className={className} onPointerEnter={() => play.current()} role="img" aria-label="The numerals 0 and 8 drawn by concentric rings that open and close in turn." />;
}

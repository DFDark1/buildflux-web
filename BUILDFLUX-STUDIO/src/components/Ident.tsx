'use client';

import { useEffect, useRef } from 'react';
import { onResize } from '@/animations/resize';
import { onTick } from '@/animations/ticker';
import { drawStudio08 } from '@/graphics/studio08';
import { useMotion } from '@/hooks/useMotion';

/** The STUDIO 08 ident, live. Runs only while it can be seen. */
export function Ident({ className, seconds = 7 }: { className?: string; seconds?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  useEffect(() => {
    const canvas = ref.current!;
    const ctx = canvas.getContext('2d')!;
    let stop: (() => void) | null = null;
    let size = 0;
    const draw = (time: number) => {
      if (!size) return;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, size, size);
      drawStudio08(ctx, size, time);
    };
    const settle = onResize(canvas, () => {
      const px = Math.round(canvas.clientWidth * Math.min(devicePixelRatio || 1, 2));
      if (px === size) return;
      size = canvas.width = canvas.height = px;
      draw(0.86);
    });
    const io = new IntersectionObserver(([e]) => {
      stop?.();
      stop = e!.isIntersecting && motion ? onTick((now) => draw(now / 1000 / seconds)) : null;
    });
    io.observe(canvas);
    return () => {
      stop?.();
      settle();
      io.disconnect();
    };
  }, [motion, seconds]);
  return <canvas ref={ref} className={className} role="img" aria-label="The numerals 0 and 8 drawn by concentric rings that open and close in turn." />;
}

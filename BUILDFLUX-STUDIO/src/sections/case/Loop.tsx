'use client';

import { useEffect, useRef, useState } from 'react';
import { Picture } from '@/components/Picture';
import type { Art } from '@/content/types';
import { useMotion } from '@/hooks/useMotion';
import styles from './Loop.module.css';

/** A silent film that plays while it is on screen, and can be stopped. */
export function Loop({ src, poster, ratio, className = '' }: { src: string; poster: Art; ratio: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const motion = useMotion();
  const [near, setNear] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (!motion) return;
    const io = new IntersectionObserver(([e]) => e!.isIntersecting && setNear(true), { rootMargin: '80% 0px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [motion]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const io = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting && !paused) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.15 });
    io.observe(v);
    return () => io.disconnect();
  }, [near, paused]);

  return (
    <div ref={box} className={`${styles.loop} ${className}`} style={{ aspectRatio: ratio }}>
      <Picture src={poster.src} alt={poster.alt} />
      {near && <video ref={video} src={src} muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} />}
      {near && (
        <button type="button" onClick={() => setPaused((p) => !p)}>
          {paused ? 'Resume' : 'Pause'}
        </button>
      )}
    </div>
  );
}

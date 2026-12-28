'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Button } from '@/components/Button';
import { Picture, wholeSizes } from '@/components/Picture';
import type { Art } from '@/content/types';
import { useMedia } from '@/hooks/useMedia';
import { useMotion } from '@/hooks/useMotion';
import styles from './Film.module.css';

interface Props {
  src: string;
  poster: Art;
  /** width divided by height */
  ratio: number;
  /** another cut for phones */
  tall?: { src: string; poster: string; ratio: number };
  /** more buttons beside Pause */
  children?: ReactNode;
  /** no controls of its own, for films shorter than five seconds. They play once each time they come into view */
  bare?: boolean;
  /** something else is on top: rest */
  rest?: boolean;
  className?: string;
}

const TALL = '(max-width: 699px)';

/** A silent film that plays while it is on screen. It can be paused, and rests for people who prefer less motion. */
export function Film({ src, poster, ratio, tall, children, bare = false, rest = false, className = '' }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const motion = useMotion();
  const phone = useMedia(TALL) && tall;
  const [near, setNear] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!motion || saver) return;
    const io = new IntersectionObserver(([e]) => e!.isIntersecting && setNear(true), { rootMargin: '80% 0px' });
    io.observe(box.current!);
    return () => io.disconnect();
  }, [motion]);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e!.isIntersecting && !paused && !rest) v.play().catch(() => {});
        else v.pause();
      },
      { threshold: bare ? 0.6 : 0.2 },
    );
    io.observe(v);
    return () => io.disconnect();
  }, [near, paused, rest, phone, bare]);

  return (
    <div className={className} style={{ '--ratio': ratio, '--tall-ratio': tall?.ratio ?? ratio } as React.CSSProperties}>
      <div ref={box} className={styles.frame}>
        <Picture src={poster.src} tall={tall?.poster} tallQuery={TALL} alt={poster.alt} sizes={wholeSizes(ratio, 100)} tallSizes="115vw" />
        {near && <video ref={video} src={phone ? tall!.src : src} muted loop={!bare} playsInline preload="auto" aria-hidden="true" tabIndex={-1} />}
      </div>
      {!bare && (near || children) && (
        <div className={styles.controls}>
          {children}
          {near && <Button onClick={() => setPaused((p) => !p)}>{paused ? 'Play' : 'Pause'}</Button>}
        </div>
      )}
    </div>
  );
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { inOut, span } from '@/animations/math';
import { Picture, fileNear } from '@/components/Picture';
import { reel } from '@/content/reel';
import { useMedia } from '@/hooks/useMedia';
import { useMotion } from '@/hooks/useMotion';
import styles from './Reel.module.css';

const TALL = '(max-aspect-ratio: 1/1)';

/** The film opens from a line between two words and pushes them off the screen. */
export function Reel() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const player = useRef<HTMLDialogElement>(null);
  const film = useRef<HTMLVideoElement>(null);
  const motion = useMotion();
  const tall = useMedia(TALL);
  const [load, setLoad] = useState(false);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState(false);

  // the opening, as a function of scroll
  useEffect(() => {
    if (!motion) return;
    const el = stage.current!;
    const rail = track.current!;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const r = rail.getBoundingClientRect();
      const p = span(-r.top, -innerHeight * 0.45, (r.height - innerHeight) * 0.72);
      const W = el.clientWidth;
      const gap = Math.max(3, inOut(p) * W);
      const push = (gap - 3) / 2;
      el.style.setProperty('--side', `${(W - gap) / 2}px`);
      el.style.setProperty('--push', `${push}px`);
      el.dataset.full = p > 0.94 ? '' : 'no';
    };
    const ask = () => (frame ||= requestAnimationFrame(draw));
    draw();
    addEventListener('scroll', ask, { passive: true });
    addEventListener('resize', ask);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener('scroll', ask);
      removeEventListener('resize', ask);
    };
  }, [motion]);

  // the loop is fetched when it is close and plays only while it is on screen
  useEffect(() => {
    const el = stage.current!;
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (!motion || saver) return;
    const near = new IntersectionObserver(([e]) => e!.isIntersecting && setLoad(true), { rootMargin: '90% 0px' });
    near.observe(el);
    return () => near.disconnect();
  }, [motion]);
  useEffect(() => {
    const v = video.current;
    if (!v || !load) return;
    const seen = new IntersectionObserver(([e]) => {
      if (e!.isIntersecting && !paused && !open) v.play().catch(() => {});
      else v.pause();
    }, { threshold: 0.2 });
    seen.observe(v);
    return () => seen.disconnect();
  }, [load, paused, open, tall]);

  const play = () => {
    setOpen(true);
    player.current?.showModal();
    const f = film.current!;
    f.currentTime = 0;
    f.play().catch(() => {});
  };
  const close = () => {
    film.current?.pause();
    setOpen(false);
  };

  return (
    <section className={styles.section} data-scheme="light" aria-label="Studio reel">
      <div ref={track} className={styles.track}>
        <div ref={stage} className={styles.stage}>
          <p className={`wide ${styles.words}`}>
            <span>{reel.words[0]}</span> <span>{reel.words[1]}</span>
          </p>
          <div className={styles.film}>
            <Picture src={reel.poster} tall={reel.posterTall} tallQuery={TALL} alt={reel.alt} className={styles.poster} />
            {load && (
              <video ref={video} className={styles.video} src={tall ? reel.loopTall : reel.loop} muted loop playsInline preload="auto" aria-hidden="true" tabIndex={-1} />
            )}
          </div>
          <div className={styles.bar}>
            <p>{reel.note}</p>
            <div>
              {load && (
                <button type="button" onClick={() => setPaused((p) => !p)}>
                  {paused ? 'Resume' : 'Pause'}
                </button>
              )}
              <button type="button" className={styles.play} onClick={play}>
                {reel.open}
              </button>
            </div>
          </div>
        </div>
      </div>
      <dialog ref={player} className={styles.player} aria-label="Studio reel" onClose={close}>
        <video ref={film} src={open ? reel.film : undefined} controls playsInline poster={fileNear(reel.poster, 1200, 'webp')}>
          <track kind="captions" src="/video/reel.vtt" srcLang="en" label="Description" />
        </video>
        <button type="button" onClick={() => player.current?.close()}>
          Close
        </button>
      </dialog>
    </section>
  );
}

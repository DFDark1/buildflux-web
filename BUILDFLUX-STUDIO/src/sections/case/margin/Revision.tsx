'use client';

import { useEffect, useRef, useState } from 'react';
import { clamp, span } from '@/animations/math';
import { Picture } from '@/components/Picture';
import { useMotion } from '@/hooks/useMotion';
import styles from './Margin.module.css';

const COUNT = 48;
const CHANGES = [
  { what: 'Title', from: 'Behind the sculpture', to: 'Clear of it, 24% larger' },
  { what: 'Sculpture', from: 'Centred, turned 17°', to: 'Moved right, turned −19°' },
  { what: 'Light', from: '2.6 m source, from the front', to: '0.22 m source, from the left' },
  { what: 'Metal', from: 'Seven steel tubes', to: 'Tubes two and three in brass' },
];
const file = (i: number, ext: string) => `/live/margin/artwork/seq/landscape/${String(i).padStart(3, '0')}.${ext}`;

/** The 48 rendered pictures between Version 01 and Version 02, turned by scrolling. */
export function Revision() {
  const track = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const motion = useMotion();
  const [done, setDone] = useState(0);

  useEffect(() => {
    if (!motion) return;
    const el = canvas.current!;
    const rail = track.current!;
    const ctx = el.getContext('2d')!;
    const frames: (HTMLImageElement | undefined)[] = [];
    let wanted = 0;
    let shown = -1;
    let asked = 0;
    let alive = true;

    const draw = () => {
      asked = 0;
      const r = rail.getBoundingClientRect();
      const p = clamp(-r.top / Math.max(1, r.height - innerHeight));
      wanted = Math.round(span(p, 0.12, 0.88) * (COUNT - 1));
      setDone(Math.min(CHANGES.length, Math.floor(span(p, 0.2, 0.86) * CHANGES.length + 0.02)));
      // the nearest picture that has arrived
      let best = -1;
      for (let d = 0; d < COUNT && best < 0; d++) best = frames[wanted - d] ? wanted - d : frames[wanted + d] ? wanted + d : -1;
      if (best < 0 || best === shown) return;
      shown = best;
      ctx.drawImage(frames[best]!, 0, 0, el.width, el.height);
    };
    const ask = () => (asked ||= requestAnimationFrame(draw));

    // coarse steps first, so the whole move works early and then gets finer
    const load = async () => {
      let ext = 'avif';
      const get = async (i: number) => {
        const img = new Image();
        img.src = file(i, ext);
        await img.decode();
        if (!alive) return;
        frames[i] = img;
        ask();
      };
      await get(0).catch(() => {
        ext = 'webp';
        return get(0).catch(() => {});
      });
      for (const step of [16, 8, 4, 2, 1]) {
        const batch = [];
        for (let i = 0; i < COUNT; i += step) if (!frames[i]) batch.push(get(i).catch(() => {}));
        if (step === 16) batch.push(get(COUNT - 1).catch(() => {}));
        await Promise.all(batch);
        if (!alive) return;
      }
    };
    const io = new IntersectionObserver(([e]) => {
      if (!e!.isIntersecting) return;
      io.disconnect();
      load();
    }, { rootMargin: '120% 0px' });
    io.observe(rail);
    addEventListener('scroll', ask, { passive: true });
    ask();
    return () => {
      alive = false;
      io.disconnect();
      cancelAnimationFrame(asked);
      removeEventListener('scroll', ask);
    };
  }, [motion]);

  return (
    <section className={styles.revision} aria-labelledby="revision-title">
      <div className={styles.revisionHead}>
        <h2 id="revision-title">Every frame in between is a render</h2>
        <p>
          A requested change is one number in the scene. It moves the title, the sculpture, the light and the metal together. The pictures between the two versions are
          rendered, not blended.
        </p>
      </div>
      <div ref={track} className={styles.track}>
        <div className={styles.revisionStage} data-clear>
          <div className={styles.frame}>
            <Picture src="margin/form03-landscape-v1" alt="The campaign picture changing from Version 01 to Version 02." sizes="(max-width: 899px) 100vw, 66vw" />
            {motion && <canvas ref={canvas} width={1200} height={800} aria-hidden="true" />}
          </div>
          <dl>
            {CHANGES.map((c, i) => (
              <div key={c.what} data-done={done > i || !motion || undefined}>
                <dt>{c.what}</dt>
                <dd className={styles.from}>{c.from}</dd>
                <dd className={styles.to}>{c.to}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
    </section>
  );
}

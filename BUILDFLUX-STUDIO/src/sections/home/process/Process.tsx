'use client';

import { useEffect, useRef, useState } from 'react';
import { clamp } from '@/animations/math';
import { onResize } from '@/animations/resize';
import { Picture } from '@/components/Picture';
import { process } from '@/content/process';
import { useMotion } from '@/hooks/useMotion';
import type { ProcessStage } from './stage';
import styles from './Process.module.css';

const N = process.steps.length;

export function Process() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (!motion) return;
    const rail = track.current!;
    const box = stage.current!;
    const place = host.current!;
    let live: ProcessStage | null = null;
    let wanted = false;
    let frame = 0;
    const at = () => {
      const r = rail.getBoundingClientRect();
      return clamp(-r.top / Math.max(1, r.height - innerHeight)) * N;
    };
    const draw = () => {
      frame = 0;
      const p = at();
      setStep(Math.min(N - 1, Math.floor(p + 0.12)));
      live?.draw(p);
    };
    const ask = () => (frame ||= requestAnimationFrame(draw));
    const start = async () => {
      if (live) return;
      try {
        const { ProcessStage } = await import('./stage');
        if (!wanted || live) return;
        live = new ProcessStage(place);
        live.resize();
        box.dataset.webgl = 'on';
        ask();
      } catch {
        box.dataset.webgl = 'off';
      }
    };
    // built when it is about to be needed, taken down when it is far away
    const io = new IntersectionObserver(([e]) => {
      wanted = e!.isIntersecting;
      if (wanted) start();
      else {
        live?.dispose();
        live = null;
        delete box.dataset.webgl;
      }
    }, { rootMargin: '80% 0px' });
    io.observe(rail);
    const settle = onResize(box, () => {
      live?.resize();
      ask();
    });
    addEventListener('scroll', ask, { passive: true });
    ask();
    return () => {
      wanted = false;
      cancelAnimationFrame(frame);
      removeEventListener('scroll', ask);
      io.disconnect();
      settle();
      live?.dispose();
    };
  }, [motion]);

  // the bar at the top follows the ground of each step
  useEffect(() => {
    dispatchEvent(new Event('grounds'));
  }, [step]);

  const go = (i: number) => {
    const t = track.current!;
    const top = t.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + ((t.offsetHeight - innerHeight) * (i + (i === N - 1 ? 0.6 : 0.45))) / N, behavior: 'smooth' });
  };

  return (
    <section className={styles.section} aria-labelledby="process-title" data-scheme={motion && step === 2 ? 'dark' : 'light'} data-step={step} data-clear>
      <div ref={track} className={styles.track}>
        <div ref={stage} className={styles.stage}>
          <div className={styles.head}>
            <h2 id="process-title">{process.title}</h2>
            <ol className={styles.index} aria-label="Steps">
              {process.steps.map((s, i) => (
                <li key={s.id}>
                  <button type="button" onClick={() => go(i)} aria-current={step === i ? 'step' : undefined}>
                    {s.name}
                  </button>
                </li>
              ))}
            </ol>
          </div>
          <div ref={host} className={styles.canvas} aria-hidden="true" />
          <ul className={styles.formats} data-on={step === N - 1 || undefined}>
            {process.formats.map((f) => (
              <li key={f.src}>
                <Picture src={f.src} alt={f.alt} sizes="(max-width: 699px) 100vw, 40vw" />
              </li>
            ))}
          </ul>
          <ol className={styles.steps}>
            {process.steps.map((s, i) => (
              <li key={s.id} data-on={step === i || undefined}>
                <h3 className="wide">{s.name}</h3>
                <p>{s.text}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
      <p className={styles.note}>{process.note}</p>
    </section>
  );
}

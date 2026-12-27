'use client';

import { useEffect, useRef, useState } from 'react';
import { onResize } from '@/animations/resize';
import { onTrack } from '@/animations/track';
import { groundsChanged } from '@/components/grounds';
import { Picture } from '@/components/Picture';
import { process } from '@/content/process';
import { graphics } from '@/graphics/ribbon/support';
import { useMotion } from '@/hooks/useMotion';
import { fetchNear } from '@/utilities/fetchNear';
import type { ProcessStage } from './stage';
import styles from './Process.module.css';

const N = process.steps.length;

export function Process() {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const stills = useRef<HTMLUListElement>(null);
  const formats = useRef<HTMLUListElement>(null);
  const motion = useMotion();
  const [step, setStep] = useState(0);

  useEffect(() => fetchNear(formats.current!), []);

  useEffect(() => {
    if (!motion) return;
    const rail = track.current!;
    const box = stage.current!;
    const place = host.current!;
    const standIns = stills.current!;
    let live: ProcessStage | null = null;
    let wanted = false;
    const { update, stop } = onTrack(rail, (progress) => {
      const p = progress * N;
      setStep(Math.min(N - 1, Math.floor(p + 0.12)));
      live?.draw(p);
    });
    const start = async () => {
      if (live) return;
      try {
        if (!graphics()) throw new Error('no graphics card');
        const { ProcessStage } = await import('./stage');
        if (!wanted || live) return;
        const made = await ProcessStage.create(place);
        if (!wanted || live) return made.dispose();
        live = made;
        live.resize();
        box.dataset.webgl = 'on';
        update();
      } catch {
        if (box.dataset.webgl === 'off') return;
        box.dataset.webgl = 'off';
        fetchNear(standIns);
      }
    };
    // built when it is about to be needed, taken down when it is far away
    const io = new IntersectionObserver(([e]) => {
      wanted = e!.isIntersecting;
      if (wanted) start();
      else {
        live?.dispose();
        if (live) delete box.dataset.webgl;
        live = null;
      }
    }, { rootMargin: '80% 0px' });
    io.observe(rail);
    const settle = onResize(box, () => {
      live?.resize();
      update();
    });
    return () => {
      wanted = false;
      stop();
      io.disconnect();
      settle();
      live?.dispose();
    };
  }, [motion]);

  // the bar at the top follows the ground of each step
  useEffect(() => {
    groundsChanged();
  }, [step]);

  const go = (i: number) => {
    const t = track.current!;
    const top = t.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + ((t.offsetHeight - innerHeight) * (i + (i === N - 1 ? 0.6 : 0.45))) / N, behavior: 'smooth' });
  };

  return (
    <section className={styles.section} aria-labelledby="process-title" data-scheme={motion && step === 2 ? 'dark' : 'light'} data-step={step}>
      <div ref={track} className={styles.track} data-clear>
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
          <ul ref={stills} className={styles.stills}>
            {process.stills.map((s, i) => (
              <li key={s.src} data-on={step === i || undefined}>
                <Picture src={s.src} alt={s.alt} sizes="(max-width: 699px) 33vw, 50vw" />
              </li>
            ))}
          </ul>
          <ul ref={formats} className={styles.formats} data-on={step === N - 1 || undefined}>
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

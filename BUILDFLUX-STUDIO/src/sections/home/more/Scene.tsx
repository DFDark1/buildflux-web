'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { inOut, mix, smooth, span } from '@/animations/math';
import { onTrack } from '@/animations/track';
import { ArrowLink } from '@/components/ArrowLink';
import { Picture } from '@/components/Picture';
import type { Project } from '@/content/types';
import { useMotion } from '@/hooks/useMotion';
import styles from './Scene.module.css';

/** The project's world opens from a line beside its name and pushes the name off the page. */
export function Scene({ project }: { project: Project }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  const { name, world, hero } = project;

  useEffect(() => {
    if (!motion) return;
    const el = stage.current!;
    const { stop } = onTrack(track.current!, (_, box) => {
      const p = span(-box.top, -innerHeight * 0.3, (box.height - innerHeight) * 0.8);
      const W = el.clientWidth;
      const pad = parseFloat(getComputedStyle(el).paddingLeft);
      const left = mix(pad, 0, smooth(span(p, 0, 0.35)));
      const right = mix(pad + 3, W, inOut(p));
      el.style.setProperty('--left', `${left.toFixed(1)}px`);
      el.style.setProperty('--right', `${(W - right).toFixed(1)}px`);
      el.style.setProperty('--push', `${(right - pad - 3).toFixed(1)}px`);
    });
    return stop;
  }, [motion]);

  return (
    <section data-scheme="light" aria-labelledby={`project-${project.slug}`}>
      <div ref={track} className={styles.track}>
        <div ref={stage} className={styles.stage}>
          <p className={`wide ${styles.before}`} aria-hidden="true">
            {name}
          </p>
          <div className={styles.world} data-scheme={world.scheme} style={{ '--ground': world.ground, '--on': world.text, '--strong-line': world.accent } as CSSProperties}>
            <Picture src={hero!.wide.src} tall={hero!.tall.src} alt={hero!.wide.alt} className={styles.key} />
            <h2 id={`project-${project.slug}`} className={`wide ${styles.name}`}>
              {name}
            </h2>
            {hero!.front && <Picture src={hero!.front} alt="" className={`${styles.key} ${styles.front}`} />}
            <div className={styles.text}>
              <p className={styles.line}>{project.line}</p>
              <p>{project.summary}</p>
              <p className={styles.origin}>{project.origin}</p>
              <p className={styles.actions}>
                <ArrowLink href={`/work/${project.slug}`} strong>
                  Read the case study<span className="sr-only"> of {name}</span>
                </ArrowLink>
                {project.live && (
                  <ArrowLink href={project.live.href} external>
                    {project.live.label}
                  </ArrowLink>
                )}
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

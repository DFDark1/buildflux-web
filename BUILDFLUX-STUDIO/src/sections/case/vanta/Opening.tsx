'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { onResize } from '@/animations/resize';
import { Picture } from '@/components/Picture';
import { VantaMark } from '@/components/VantaMark';
import type { Project } from '@/content/types';
import { invitation } from '@/content/vanta';
import { keyboardIn, type View } from '@/graphics/k75/place';
import { useMotion } from '@/hooks/useMotion';
import styles from './Vanta.module.css';

/** Exactly the view of the still picture, so the live keyboard can take its place unnoticed. */
const look = (): View => (innerWidth / innerHeight >= 0.86 && innerWidth >= 700 ? { t: 6.75, cover: true } : { t: 6.75, centre: 1, lift: 0.16, az: 30, el: 12, dist: 0.55 });

/**
 * The project's name stands on the wall behind the keyboard: it is cut out where the board is. When
 * the live keyboard arrives, it replaces the picture below, and its keys go down under the pointer
 * and with the visitor's own typing.
 */
export function Opening({ project }: { project: Project }) {
  const host = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  useEffect(() => {
    if (!motion) return;
    const el = host.current!;
    const keyboard = keyboardIn(el, look());
    if (!keyboard) return;
    const settle = onResize(el, () => keyboard.want(look()));
    return () => {
      settle();
      keyboard.stop();
    };
  }, [motion]);

  const hero = project.hero!;
  return (
    <header className={styles.opening} data-scheme="dark" data-clear style={{ '--matte': `url("/projects/${hero.matte}")` } as CSSProperties}>
      <Picture src={hero.wide.src} tall={hero.tall.src} alt={hero.wide.alt} first className={styles.picture} />
      <div ref={host} className={styles.canvas} aria-hidden="true" />
      <h1>
        <span className={styles.wall}>
          <VantaMark className={styles.mark} />
        </span>
        <span className="sr-only">VANTA </span>
        <span className={styles.model}>K75 HE</span>
      </h1>
      <p className={styles.claim}>
        {project.line.split(/(?<=\.) /).map((s) => (
          <span key={s}>{s} </span>
        ))}
      </p>
      <p className={styles.invitation}>
        <span>
          {invitation.typed} <i>{invitation.more}</i>
        </span>
        <span>{invitation.touched}</span>
      </p>
    </header>
  );
}

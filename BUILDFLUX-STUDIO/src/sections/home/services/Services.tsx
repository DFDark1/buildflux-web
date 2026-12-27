'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowLink } from '@/components/ArrowLink';
import { Picture } from '@/components/Picture';
import { services } from '@/content/services';
import { useMotion } from '@/hooks/useMotion';
import { fetchNear } from '@/utilities/fetchNear';
import styles from './Services.module.css';

/**
 * Four lines of type. The open one narrows along the width axis of the typeface and the picture
 * takes the room, so every line is always exactly as wide as the page.
 */
export function Services() {
  const [open, setOpen] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  const motion = useMotion();

  useEffect(() => fetchNear(list.current!), []);

  // films in open rows play, others rest
  useEffect(() => {
    const films = [...list.current!.querySelectorAll('video')];
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const v = e.target as HTMLVideoElement;
        if (e.isIntersecting && motion && v.closest('[data-open]')) v.play().catch(() => {});
        else v.pause();
      }
    });
    films.forEach((f) => io.observe(f));
    return () => io.disconnect();
  }, [open, motion]);

  return (
    <section id="services" className={styles.section} data-scheme="light" aria-labelledby="services-title">
      <h2 id="services-title" className={styles.title}>
        What you can commission
      </h2>
      <ul ref={list}>
        {services.map((s, i) => {
          const on = open === i;
          return (
            <li key={s.id} className={styles.row} data-open={on || undefined}>
              <h3 className="wide">
                <button type="button" aria-expanded={on} aria-controls={`service-${s.id}`} onClick={() => setOpen(on ? -1 : i)}>
                  <span className={styles.word}>{s.title[0]}</span>{' '}
                  <span className={styles.window} aria-hidden="true">
                    <Picture src={s.picture.src} alt="" sizes="(max-width: 699px) 100vw, 50vw" className={styles.picture} style={{ '--focus-at': s.picture.focus ?? '50% 50%' } as React.CSSProperties} />
                    {s.film && on && <video src={s.film} muted loop playsInline preload="none" tabIndex={-1} />}
                  </span>
                  <span className={styles.word}>{s.title[1]}</span>
                </button>
              </h3>
              <div id={`service-${s.id}`} className={styles.more} inert={!on}>
                <div>
                  <p>{s.text}</p>
                  <ul>
                    {s.capabilities.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <ArrowLink href={{ pathname: '/contact', query: { service: s.id } }}>Ask about this</ArrowLink>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

'use client';

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { onResize } from '@/animations/resize';
import { ArrowLink } from '@/components/ArrowLink';
import { Picture } from '@/components/Picture';
import { graphics } from '@/graphics/ribbon/support';
import { margin } from '@/content/projects/margin';
import { pinned } from '@/content/title';
import { useMotion } from '@/hooks/useMotion';
import { MarginMark } from './MarginMark';
import { drawTitle } from './prelude';
import type { TitleStage } from './stage';
import styles from './Title.module.css';

interface Props {
  children: ReactNode;
  name: ReactNode;
  still: ReactNode;
  prelude: ReactNode;
  vars: Record<string, number>;
}

export function TitleLive({ children, name, still, prelude, vars }: Props) {
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const wall = useRef<HTMLDivElement>(null);
  const grab = useRef<HTMLDivElement>(null);
  const live = useRef<TitleStage | null>(null);
  const motion = useMotion();
  const [scene, setScene] = useState(false);
  /** the comment that is open, or none */
  const [open, setOpen] = useState<number | null>(0);

  // Arriving from another page the script in the markup does not run, so its work is done here.
  useLayoutEffect(() => {
    const el = stage.current!;
    if (el.dataset.phase) return;
    const page = document.documentElement.dataset;
    if (page.webgl === 'off') el.dataset.webgl = 'off';
    const moving = page.motion === 'on' && page.webgl !== 'off';
    el.dataset.phase = moving ? 'lines' : 'still';
    drawTitle(el, moving ? 0 : 1);
  }, []);

  // On the smallest phones an open comment would cover the object. There it waits to be tapped.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the size is only known in the browser
    if (innerWidth < 360 || innerHeight < 600) setOpen(null);
  }, []);

  // As long as nothing is live, the still title follows the size of the window.
  useEffect(() => {
    const el = stage.current!;
    return onResize(el, () => {
      if (el.dataset.phase === 'still') drawTitle(el, 1);
    });
  }, []);

  useEffect(() => {
    if (!motion) return;
    const left = new AbortController();
    const el = stage.current!;
    // no WebGL, or too slow: the still title and the still campaign take over, one below the other
    const giveUp = () => {
      if (left.signal.aborted) return;
      const inScene = scrollY > innerHeight && live.current;
      live.current?.dispose();
      live.current = null;
      el.dataset.webgl = 'off';
      document.documentElement.dataset.webgl = 'off';
      el.dataset.phase = 'still';
      drawTitle(el, 1);
      setScene(false);
      if (inScene && section.current!.getBoundingClientRect().bottom > 0) wall.current!.parentElement!.scrollIntoView({ behavior: 'instant' });
    };
    if (!graphics()) return giveUp();
    import('./stage')
      .then(async ({ TitleStage }) => {
        if (left.signal.aborted) return;
        live.current = await TitleStage.create(
          {
            section: section.current!,
            stage: el,
            svg: el.querySelector('svg')!,
            host: host.current!,
            wall: wall.current!,
            grab: grab.current!,
            pins: [...el.querySelectorAll<HTMLElement>('[data-pin]')].map((pin, i) => ({ el: pin, at: pinned[i]!.at })),
            heading: el.querySelector<HTMLElement>('[data-heading]')!,
            headline: el.querySelector<HTMLElement>('[data-headline]')!,
          },
          { onScene: setScene, onTooSlow: giveUp },
          left.signal,
        );
      })
      .catch(giveUp);
    return () => {
      left.abort();
      live.current?.dispose();
      live.current = null;
      delete el.dataset.webgl;
      el.dataset.phase = 'still';
    };
  }, [motion]);

  /** Keyboard focus can reach the scene before scrolling does. Bring the scroll along. */
  const follow = (inScene: boolean) => {
    const s = live.current;
    if (!s || inScene === scene) return;
    scrollTo({ top: inScene ? s.sceneOffset() : 0, behavior: 'instant' });
  };

  return (
    <section ref={section} className={styles.section} data-scheme="light" data-title data-clear aria-label="Introduction">
      <span id="work" className={styles.anchor} />
      <div ref={stage} className={styles.stage} data-title-stage style={vars as CSSProperties} suppressHydrationWarning>
        {name}
        {still}
        <div className={styles.foot} data-gone={scene || undefined} onFocusCapture={() => follow(false)}>
          {children}
          <button type="button" className={styles.turn} onClick={() => live.current?.turn()}>
            Turn the B
          </button>
        </div>
        {prelude}

        <div className={styles.world} data-scheme="dark" onFocusCapture={() => follow(true)}>
          <div ref={wall} className={styles.wall}>
            <Picture src="margin/form03-hero" tall="margin/form03-herotall" alt="" className={styles.campaign} />
          </div>
          <div className={styles.scene} data-on={scene || undefined}>
            <p className={styles.project} data-heading>
              <MarginMark />
              {margin.name}
              <span>{margin.origin}</span>
            </p>
            <h2 className={styles.line} data-headline>
              <span>A better way</span> <span>to see</span> <span>feedback.</span>
            </h2>
            <div className={styles.text}>
              <p>{margin.summary}</p>
              <p className={styles.actions}>
                <ArrowLink href={`/work/${margin.slug}`} strong>
                  Read the case study<span className="sr-only"> of {margin.name}</span>
                </ArrowLink>
                <ArrowLink href={margin.live!.href} external>
                  {margin.live!.label}
                </ArrowLink>
              </p>
            </div>
          </div>
        </div>

        <div ref={host} className={styles.canvas} aria-hidden="true" />
        <div ref={grab} className={styles.grab} aria-hidden="true" />

        <div className={styles.pins} data-on={scene || undefined} onFocusCapture={() => follow(true)}>
          {pinned.map((c, i) => (
            <div key={c.body} data-pin className={styles.pinAt}>
              <button
                type="button"
                className={styles.pin}
                aria-pressed={open === i}
                aria-label={`${c.settled ? 'Resolved c' : '1, c'}omment by ${c.author}: ${c.body}`}
                onClick={() => setOpen(open === i ? null : i)}
              >
                {c.settled ? (
                  <svg viewBox="0 0 12 12" aria-hidden="true">
                    <path d="m2.2 6.4 2.5 2.5 5-5.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
                  </svg>
                ) : (
                  '1'
                )}
              </button>
              <figure className={styles.comment} data-on={(scene && open === i) || undefined} aria-hidden={open !== i}>
                <figcaption>
                  {c.author} <time>{c.time}</time>
                </figcaption>
                <blockquote>{c.body}</blockquote>
              </figure>
            </div>
          ))}
        </div>
        <button
          type="button"
          className={styles.hint}
          data-on={scene || undefined}
          tabIndex={scene ? 0 : -1}
          onClick={() => live.current?.turn()}
        >
          <span>Turn it.</span> <span>The comments stay on the metal.</span>
        </button>
      </div>
    </section>
  );
}

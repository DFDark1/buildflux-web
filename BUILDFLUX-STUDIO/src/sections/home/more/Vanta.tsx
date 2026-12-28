'use client';

import { useEffect, useRef, useState } from 'react';
import { inOut, mix, smooth, smoother, span } from '@/animations/math';
import { onTrack } from '@/animations/track';
import { ArrowLink } from '@/components/ArrowLink';
import { Picture } from '@/components/Picture';
import { VantaMark } from '@/components/VantaMark';
import type { Project } from '@/content/types';
import { invitation } from '@/content/vanta';
import { keyboardIn, type View } from '@/graphics/k75/place';
import { useMotion } from '@/hooks/useMotion';
import { fetchNear } from '@/utilities/fetchNear';
import styles from './Vanta.module.css';

/** the film from the first status bar to the hero view, and the windows of scrolling it takes */
const FILM = [0.3, 6.75] as const;
const LIGHTS = [0.3, 2.7] as const;
/** from here on the text stands */
const LIT = 5.7;

/** The film's own camera, with room for the text below. On tall screens the board turns and comes closer. */
function look(t: number): View {
  const end = smoother(span(t, 3.6, FILM[1]));
  if (innerWidth / innerHeight >= 0.86) return { t, cover: true, lift: 0.13 * end };
  return { t, centre: 1, lift: 0.16, az: 30 * end, el: 12 * end, dist: mix(0.86, 0.55, end) };
}

/**
 * Out of the light studio into VANTA's world: black opens from the line, three status bars come on,
 * the light runs across the legends, and the keyboard is there. Then it can be typed on.
 */
export function Vanta({ project }: { project: Project }) {
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const motion = useMotion();
  const [lit, setLit] = useState(false);
  /** pictures instead of live 3D */
  const [still, setStill] = useState(false);
  const { name, hero, line, summary, origin, slug } = project;

  useEffect(() => {
    if (!motion) return;
    const el = stage.current!;
    const keyboard = keyboardIn(host.current!, look(FILM[0]), { onGone: () => setStill(true) });
    // only the browser knows its graphics card
    setStill(!keyboard);
    const near = keyboard ? undefined : fetchNear(el);
    const { stop } = onTrack(track.current!, (_, box) => {
      const y = -box.top / innerHeight;
      const open = span(y, -0.3, 0.75);
      const W = el.clientWidth;
      const pad = parseFloat(getComputedStyle(el).paddingLeft);
      const left = mix(pad, 0, smooth(span(open, 0, 0.35)));
      const right = mix(pad + 3, W, inOut(open));
      el.style.setProperty('--left', `${left.toFixed(1)}px`);
      el.style.setProperty('--right', `${(W - right).toFixed(1)}px`);
      el.style.setProperty('--push', `${(right - pad - 3).toFixed(1)}px`);
      const t = mix(FILM[0], FILM[1], span(y, LIGHTS[0], LIGHTS[1]));
      keyboard?.want(look(t));
      // the picture below comes up with the light, in case the live one is still on its way
      el.style.setProperty('--light', keyboard ? span(t, 3.4, 6.2).toFixed(3) : '1');
      setLit(keyboard ? t > LIT : open > 0.7);
    });
    return () => {
      stop();
      near?.();
      keyboard?.stop();
    };
  }, [motion]);

  /** Keyboard focus can get here before the light does. */
  const follow = () => {
    const box = track.current!.getBoundingClientRect();
    if (motion && !lit) scrollBy({ top: box.top + innerHeight * (still ? 1 : LIGHTS[1] + 0.1), behavior: 'instant' });
  };

  return (
    <section data-scheme="light" aria-labelledby={`project-${slug}`}>
      <div ref={track} className={styles.track} data-still={still || undefined}>
        <div ref={stage} className={styles.stage}>
          <p className={`wide ${styles.before}`} aria-hidden="true">
            {name}
          </p>
          <div className={styles.world} data-scheme="dark" data-on={lit || undefined}>
            <Picture src={hero!.wide.src} tall={hero!.tall.src} alt={hero!.wide.alt} className={styles.key} />
            <div ref={host} className={styles.canvas} aria-hidden="true" />
            <p className={styles.project}>
              <VantaMark /> <b>K75 HE</b> <span>{origin}</span>
            </p>
            <div className={styles.text} onFocusCapture={follow}>
              <h2 id={`project-${slug}`} className={styles.line}>
                <span className="sr-only">{name}: </span>
                {line.split(/(?<=\.) /).map((s) => (
                  <span key={s}>{s} </span>
                ))}
              </h2>
              <div>
                <p>{summary}</p>
                <p>
                  <ArrowLink href={`/work/${slug}`} strong>
                    Read the case study<span className="sr-only"> of {name}</span>
                  </ArrowLink>
                </p>
              </div>
            </div>
            <p className={styles.hint}>
              <span>
                {invitation.typed} <i>{invitation.more}</i>
              </span>
              <span>{invitation.touched}</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

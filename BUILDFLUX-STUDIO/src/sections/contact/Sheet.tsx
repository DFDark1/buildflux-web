'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { Spring } from '@/animations/math';
import { onTick } from '@/animations/ticker';
import { composeLine, glyphs } from '@/graphics/letterforms';
import { useMotion } from '@/hooks/useMotion';
import { details, progress, serviceLabels, type Brief } from '@/utilities/brief';
import styles from './Sheet.module.css';

const G = glyphs();
const W = 520;
const H = 92;
const draw = (open: number) => composeLine(G, { w: W, h: H, s: 13, g: 6, open });

/** The letterhead. Its B is a line until the brief has what it needs. */
function Letterhead({ done }: { done: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const spring = useRef(new Spring(0, 0, 90, 14));
  const motion = useMotion();
  useEffect(() => {
    const s = spring.current;
    s.to = done;
    const paths = ref.current!.querySelectorAll('path');
    const put = () =>
      draw(Math.max(0, s.x)).forEach((c, i) => {
        paths[i]!.setAttribute('d', c.d);
        paths[i]!.setAttribute('transform', `translate(${c.x.toFixed(2)} 0)`);
      });
    if (!motion) {
      s.set(done);
      put();
      return;
    }
    const stop = onTick((_, dt) => {
      s.step(dt);
      put();
      if (s.still) stop();
    });
    return stop;
  }, [done, motion]);
  return (
    <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className={styles.mark} aria-hidden="true">
      {draw(0).map((c, i) => (
        <path key={i} d={c.d} transform={`translate(${c.x.toFixed(2)} 0)`} data-curve={c.curve || undefined} />
      ))}
    </svg>
  );
}

const Blank = ({ children }: { children: ReactNode }) => <span className={styles.blank}>{children}</span>;

/** The brief as it will arrive. It is typeset while it is being written. */
export function Sheet({ brief }: { brief: Brief }) {
  const needs = serviceLabels(brief);
  const extra = details(brief);
  return (
    <aside className={styles.wrap} aria-label="Preview of your brief">
      <div className={styles.sheet}>
        <Letterhead done={progress(brief)} />
        <h2>Project brief</h2>
        <p className={styles.needs}>{needs.length ? needs.join(', ') : <Blank>What you need</Blank>}</p>
        <div className={styles.body}>
          {brief.description.trim() ? (
            brief.description.trim().split(/\n+/).map((p, i) => <p key={i}>{p}</p>)
          ) : (
            <p>
              <Blank>What you are building, in your own words.</Blank>
            </p>
          )}
        </div>
        {extra.length > 0 && (
          <dl>
            {extra.map((d) => (
              <div key={d.term}>
                <dt>{d.term}</dt>
                <dd>{d.detail}</dd>
              </div>
            ))}
          </dl>
        )}
        <p className={styles.sign}>
          {brief.name.trim() || <Blank>Your name</Blank>}
          <br />
          {brief.email.trim() || <Blank>Your email</Blank>}
        </p>
      </div>
    </aside>
  );
}

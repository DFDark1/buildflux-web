'use client';

import { useRef, useState } from 'react';
import { ArrowLink } from '@/components/ArrowLink';
import { Picture } from '@/components/Picture';
import { margin } from '@/content/projects/margin';
import styles from './Margin.module.css';

/** The product itself. It loads when someone asks for it, not before. */
export function Live() {
  const [on, setOn] = useState(false);
  const frame = useRef<HTMLIFrameElement>(null);
  return (
    <section className={styles.live} data-scheme="dark" aria-labelledby="live-title">
      <div className={styles.liveHead}>
        <h2 id="live-title" className="wide">
          Now use it.
        </h2>
        <div>
          <p>Pin a comment, compare the versions, turn the sculpture, approve the work. What you do stays in your own browser.</p>
          <ArrowLink href={margin.live!.href} external strong>
            Open it full size
          </ArrowLink>
        </div>
      </div>
      <div className={styles.window}>
        {on ? (
          <iframe ref={frame} src={`${margin.live!.href}#demo`} title="MARGIN, live product demonstration" onLoad={() => frame.current?.focus()} />
        ) : (
          <button type="button" onClick={() => setOn(true)}>
            <Picture src="margin/ui-app" alt="" sizes="100vw" />
            <span>Start it here</span>
          </button>
        )}
      </div>
    </section>
  );
}

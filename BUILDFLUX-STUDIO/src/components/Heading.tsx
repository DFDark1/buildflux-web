import type { ReactNode } from 'react';
import styles from './Heading.module.css';

/** Every section says what it is, and in one sentence what is in it. */
/** `strong`: larger, with a line under it, where a picture with large words of its own follows. */
export function Heading({ id, title, strong = false, children }: { id: string; title: string; strong?: boolean; children?: ReactNode }) {
  return (
    <div className={`${styles.head} ${strong ? styles.strong : ''}`}>
      <h2 id={id} className="wide">
        {title}
      </h2>
      {children && <p>{children}</p>}
    </div>
  );
}

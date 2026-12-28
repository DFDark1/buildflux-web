import type { ReactNode } from 'react';
import styles from './Heading.module.css';

/** Every section says what it is, and in one sentence what is in it. */
export function Heading({ id, title, children }: { id: string; title: string; children?: ReactNode }) {
  return (
    <div className={styles.head}>
      <h2 id={id} className="wide">
        {title}
      </h2>
      {children && <p>{children}</p>}
    </div>
  );
}

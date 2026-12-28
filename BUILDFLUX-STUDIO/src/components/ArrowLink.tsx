import type { ComponentProps } from 'react';
import { Go } from './Go';
import styles from './ArrowLink.module.css';

/** To the right inside the site, up and out where a link opens another window. */
export function Arrow({ out = false }: { out?: boolean }) {
  return (
    <svg className={styles.arrow} viewBox="0 0 12 12" aria-hidden="true">
      <path d={out ? 'M2 10 10 2M3.4 2H10v6.6' : 'M.6 6h10M6.2 1.4 10.8 6l-4.6 4.6'} fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

/** An underlined link with an arrow, for the second most important thing. The first is a button. */
export function ArrowLink({ children, className = '', ...rest }: ComponentProps<typeof Go>) {
  return (
    <Go className={`${styles.link} ${className}`} {...rest}>
      <span className={styles.label}>{children}</span>
      <Arrow />
    </Go>
  );
}

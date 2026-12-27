import Link from 'next/link';
import type { ComponentProps } from 'react';
import styles from './ArrowLink.module.css';

export function Arrow({ down = false }: { down?: boolean }) {
  return (
    <svg className={styles.arrow} data-down={down || undefined} viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2 10 10 2M3.4 2H10v6.6" fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}

type Props = ComponentProps<typeof Link> & { strong?: boolean; external?: boolean };

/** The site's one kind of action: words on a line, and an arrow. `strong` is for the main action. */
export function ArrowLink({ children, strong = false, external = false, className = '', ...rest }: Props) {
  const cls = `${styles.link} ${strong ? styles.strong : ''} ${className}`;
  const body = (
    <>
      <span className={styles.label}>{children}</span>
      <Arrow />
    </>
  );
  if (external)
    return (
      <a className={cls} href={String(rest.href)} target="_blank" rel="noopener">
        {body}
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  return (
    <Link className={cls} {...rest}>
      {body}
    </Link>
  );
}

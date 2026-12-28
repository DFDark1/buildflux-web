import type { ComponentProps } from 'react';
import { Arrow } from './ArrowLink';
import { Go } from './Go';
import styles from './Button.module.css';

interface Look {
  /** the one main action of a screen */
  main?: boolean;
}

/** A link that looks like what it is: something to press. */
export function ButtonLink({ main = false, external = false, className = '', children, ...rest }: ComponentProps<typeof Go> & Look & { external?: boolean }) {
  const cls = `${styles.button} ${main ? styles.main : ''} ${className}`;
  if (external)
    return (
      <a className={cls} href={String(rest.href)} target="_blank" rel="noopener">
        {children} <Arrow out />
        <span className="sr-only"> (opens in a new tab)</span>
      </a>
    );
  return (
    <Go className={cls} {...rest}>
      {children}
    </Go>
  );
}

export function Button({ main = false, className = '', ...rest }: ComponentProps<'button'> & Look) {
  return <button type="button" className={`${styles.button} ${main ? styles.main : ''} ${className}`} {...rest} />;
}

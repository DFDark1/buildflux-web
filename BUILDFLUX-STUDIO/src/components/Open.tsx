'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import styles from './Open.module.css';

/** Opens its content from a line at the left edge the first time it is seen. */
export function Open({ children, className = '', late = false }: { children: ReactNode; className?: string; late?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current!;
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e!.isIntersecting) return;
        el.dataset.in = '';
        io.disconnect();
      },
      { rootMargin: '0px 0px -14% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`${styles.open} ${className}`} data-late={late || undefined}>
      <div>{children}</div>
    </div>
  );
}

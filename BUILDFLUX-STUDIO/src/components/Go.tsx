'use client';

import Link from 'next/link';
import type { ComponentProps, MouseEvent } from 'react';

const show = (hash: string) => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();

/**
 * A link inside the site. In two cases Next.js changes nothing on the screen, so it goes there itself:
 * when the address is already the one of the link ("Work" in the bar would lead to the work once and
 * never again), and when it leads to a place on this page and only the query before it is different.
 */
export function Go({ onClick, ...rest }: ComponentProps<typeof Link>) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const { href, hash, pathname, search } = e.currentTarget;
    if (href === location.href) {
      e.preventDefault();
      if (hash) show(hash);
      else scrollTo({ top: 0 });
    } else if (hash && pathname === location.pathname && search !== location.search) {
      e.preventDefault();
      history.pushState(null, '', href);
      show(hash);
    }
  };
  return <Link {...rest} onClick={go} />;
}

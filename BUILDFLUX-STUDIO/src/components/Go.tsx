'use client';

import Link from 'next/link';
import type { ComponentProps, MouseEvent } from 'react';

/**
 * A link inside the site. Next.js does nothing when the address is already the one of the link, so
 * "Work" in the bar would lead to the work once and never again. In that case it goes there itself.
 */
export function Go({ onClick, ...rest }: ComponentProps<typeof Link>) {
  const go = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const { href, hash } = e.currentTarget;
    if (href !== location.href) return;
    e.preventDefault();
    if (hash) document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView();
    else scrollTo({ top: 0 });
  };
  return <Link {...rest} onClick={go} />;
}

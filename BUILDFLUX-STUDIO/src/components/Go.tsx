'use client';

import Link from 'next/link';
import type { ComponentProps, MouseEvent } from 'react';

/** A link to another page. It remembers where it was pressed, so the page can open from there. */
export function Go({ onClick, ...rest }: ComponentProps<typeof Link>) {
  const press = (e: MouseEvent<HTMLAnchorElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    // a keyboard press has no position of its own
    const x = e.clientX || r.left + r.width / 2;
    document.documentElement.style.setProperty('--open-at', `${Math.round(x)}px`);
    onClick?.(e);
  };
  return <Link transitionTypes={['open']} onClick={press} {...rest} />;
}

'use client';

import { useSyncExternalStore } from 'react';

const QUERY = '(prefers-reduced-motion: reduce)';

function subscribe(done: () => void) {
  const m = matchMedia(QUERY);
  const change = () => {
    document.documentElement.dataset.motion = m.matches ? 'off' : 'on';
    done();
  };
  m.addEventListener('change', change);
  return () => m.removeEventListener('change', change);
}

/** True while the visitor has not asked for less motion. False on the server. */
export function useMotion(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => !matchMedia(QUERY).matches,
    () => false,
  );
}

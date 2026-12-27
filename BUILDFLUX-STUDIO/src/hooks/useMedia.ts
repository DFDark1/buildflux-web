'use client';

import { useCallback, useSyncExternalStore } from 'react';

/** Whether a media query matches. False on the server. */
export function useMedia(query: string): boolean {
  const subscribe = useCallback(
    (done: () => void) => {
      const m = matchMedia(query);
      m.addEventListener('change', done);
      return () => m.removeEventListener('change', done);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => matchMedia(query).matches,
    () => false,
  );
}

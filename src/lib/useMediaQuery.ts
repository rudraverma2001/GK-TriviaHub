'use client';

import { useSyncExternalStore } from 'react';

/** True while the screen matches a CSS media query. Server render and first paint assume `fallback`. */
export function useMediaQuery(query: string, fallback = false): boolean {
  return useSyncExternalStore(
    (notify) => { const m = window.matchMedia(query); m.addEventListener('change', notify); return () => m.removeEventListener('change', notify); },
    () => window.matchMedia(query).matches,
    () => fallback,
  );
}

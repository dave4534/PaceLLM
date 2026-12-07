'use client';

import {useSyncExternalStore} from 'react';

// Screens narrower than 1440 px (Dave, 2026-12-07): Pace Assistant starts closed, and Needs review moves
// each row's Slack button into its menu so the row fits.
export const NARROW_QUERY = '(max-width: 1439px)';

const subscribe = (cb: () => void) => {
  const m = window.matchMedia(NARROW_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

export function useIsNarrow(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(NARROW_QUERY).matches,
    () => false,
  );
}

'use client';

import {useSyncExternalStore} from 'react';

// Screens narrower than 1750 px (Dave, 2026-12-07: a 1512 px MacBook hides the chat; the full Needs review row fits beside it from 1750 px): Pace Assistant starts closed, and Needs review moves
// each row's Slack button into its menu so the row fits.
export const NARROW_QUERY = '(max-width: 1749px)';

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

// Phones and tablets (Dave, 2026-12-25): under 1200 px the DesktopOnly screen replaces the app.
// The same width is in globals.css (.pace-desktop-only); change both together.
const TOO_SMALL_QUERY = '(max-width: 1199px)';

const subscribeTooSmall = (cb: () => void) => {
  const m = window.matchMedia(TOO_SMALL_QUERY);
  m.addEventListener('change', cb);
  return () => m.removeEventListener('change', cb);
};

// True on the server, so a phone gets the full screen in the first paint.
export function useIsTooSmall(): boolean {
  return useSyncExternalStore(
    subscribeTooSmall,
    () => window.matchMedia(TOO_SMALL_QUERY).matches,
    () => true,
  );
}

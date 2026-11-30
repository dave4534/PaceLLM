'use client';

import {useEffect, useState} from 'react';

// Next keeps a page's state alive after you leave it, so coming back showed the old screen
// (New budget opened on the manual form because that was the last thing chosen there).
// This number goes up each time the page is left. Use it as a `key` to start clean on return.
export function useFreshOnReturn(): number {
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit(v => v + 1), []);
  return visit;
}

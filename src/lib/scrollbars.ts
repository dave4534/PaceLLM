'use client';

import {useEffect} from 'react';

// Scrollbars show only while something scrolls (Dave, 2026-11-30): no rail, just the thumb.
// globals.css hides every thumb; this marks whatever is scrolling for a moment so its thumb shows.
export function useScrollbarsWhileScrolling() {
  useEffect(() => {
    const timers = new WeakMap<Element, number>();
    const onScroll = (e: Event) => {
      const el = e.target === document ? document.documentElement : (e.target as Element);
      if (!(el instanceof Element)) return;
      el.setAttribute('data-scrolling', '');
      window.clearTimeout(timers.get(el));
      timers.set(el, window.setTimeout(() => el.removeAttribute('data-scrolling'), 900));
    };
    document.addEventListener('scroll', onScroll, {capture: true, passive: true});
    return () => document.removeEventListener('scroll', onScroll, {capture: true});
  }, []);
}

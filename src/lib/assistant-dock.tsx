'use client';

// Whether Pace Assistant's panel is open. It opens by default (Dave, 2026-12-01), except under 1280 px, but the New budget
// brief has its own AI, so the panel folds away while the brief is on screen and comes back after,
// if it was open before. The admin can still open it on the brief with the sparkle.
import {NARROW_QUERY} from './narrow';
import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';

type Dock = {isOpen: boolean; open: () => void; close: () => void; fold: () => void; unfold: () => void};

const Ctx = createContext<Dock | null>(null);

export function AssistantDock({children}: {children: ReactNode}) {
  const [isOpen, setOpen] = useState(true);
  // What the admin last chose, kept outside render so folds can read it at once.
  const openNow = useRef(true);
  // Screens that fold the assistant can overlap (the brief, then the form it fills), so they are counted.
  const folds = useRef(0);
  const reopen = useRef(false);
  const set = useCallback((v: boolean) => {
    openNow.current = v;
    setOpen(v);
  }, []);
  const open = useCallback(() => set(true), [set]);
  const close = useCallback(() => set(false), [set]);
  const fold = useCallback(() => {
    if (folds.current++ === 0) reopen.current = openNow.current;
    set(false);
  }, [set]);
  const unfold = useCallback(() => {
    folds.current = Math.max(0, folds.current - 1);
    if (folds.current === 0 && reopen.current) set(true);
    if (folds.current === 0) reopen.current = false;
  }, [set]);
  // Under 1280 px the chat would squeeze the page, so it starts closed there (Dave, 2026-12-07).
  // Checked once, after the first paint, so the admin's own open or close is never undone.
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      if (window.matchMedia(NARROW_QUERY).matches) set(false);
    });
    return () => cancelAnimationFrame(id);
  }, [set]);
  const value = useMemo(() => ({isOpen, open, close, fold, unfold}), [isOpen, open, close, fold, unfold]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAssistantDock(): Dock {
  const d = useContext(Ctx);
  if (!d) throw new Error('useAssistantDock needs AssistantDock');
  return d;
}

// Put on a screen that has its own AI: the assistant folds away while it is shown.
export function useFoldAssistant() {
  const {fold, unfold} = useAssistantDock();
  useEffect(() => {
    fold();
    return unfold;
  }, [fold, unfold]);
}

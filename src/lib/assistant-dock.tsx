'use client';

// Whether Pace Assistant's panel is open. It opens by default (Dave, 2026-12-01), but the New budget
// brief has its own AI, so the panel folds away while the brief is on screen and comes back after,
// if it was open before. The admin can still open it on the brief with the sparkle.
import {createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';

type Dock = {isOpen: boolean; open: () => void; close: () => void; fold: () => void; unfold: () => void};

const Ctx = createContext<Dock | null>(null);

export function AssistantDock({children}: {children: ReactNode}) {
  const [isOpen, setOpen] = useState(true);
  const reopen = useRef(false);
  const openNow = useRef(isOpen);
  useEffect(() => {
    openNow.current = isOpen;
  }, [isOpen]);
  const open = useCallback(() => setOpen(true), []);
  const close = useCallback(() => setOpen(false), []);
  const fold = useCallback(() => {
    reopen.current = reopen.current || openNow.current;
    openNow.current = false;
    setOpen(false);
  }, []);
  const unfold = useCallback(() => {
    if (reopen.current) {
      openNow.current = true;
      setOpen(true);
    }
    reopen.current = false;
  }, []);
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

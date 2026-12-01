'use client';

// A side panel over the middle pane (Dave, 2026-11-30): it covers 60% of the pane from the right,
// and the page behind it is dimmed like a modal. Pace Assistant, in its own pane, stays usable.
// Astryx's Drawer is fixed to the window's edge and would cover the assistant, so this is composed.
// The left menu is dimmed too (Dave, 2026-12-01), with the same scrim; pressing it closes the panel.
// Press Escape or the dimmed page to close. Focus moves into the panel and returns on close.
import {useEffect, useRef, useState, type ReactNode} from 'react';
import {createPortal} from 'react-dom';

export function SidePanel({label, onClose, children}: {label: string; onClose: () => void; children: ReactNode}) {
  const panel = useRef<HTMLDivElement>(null);
  const [nav, setNav] = useState<HTMLElement | null>(null);
  useEffect(() => setNav(document.querySelector<HTMLElement>('.astryx-side-nav')), []);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      before?.focus?.();
    };
  }, [onClose]);

  return (
    <div className="pace-side-panel-layer">
      {nav && createPortal(<button type="button" className="pace-side-panel-scrim pace-nav-scrim" aria-label={`Close ${label}`} tabIndex={-1} onClick={onClose} />, nav)}
      <button type="button" className="pace-side-panel-scrim" aria-label={`Close ${label}`} tabIndex={-1} onClick={onClose} />
      <div ref={panel} className="pace-side-panel" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
        {children}
      </div>
    </div>
  );
}

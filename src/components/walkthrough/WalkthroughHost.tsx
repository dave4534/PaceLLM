'use client';

// Mounts the designer's walkthrough once, inside the app shell, so the face shows on landing and the 45 s count to its Product tour chip
// and isn't reset by moving between pages. Each chip opens its place in the prototype.
import {useSyncExternalStore} from 'react';
import {useRouter} from 'next/navigation';
import {useUi, noFilters} from '@/lib/ui';
import {budgets} from '@/lib/data';
import {Walkthrough} from './Walkthrough';
import {walkthroughSteps} from './content';
import type {PlaceId} from './places';

const noSubscription = () => () => {};

// A budget close to its limit, so its forecast and its Budget impact have something to say.
const sample = budgets.find(b => b.status === 'Near limit') ?? budgets[0];

// Waits for the page to render, then brings a control into view and focuses it.
function focusLater(find: () => Element | null | undefined, then?: (el: HTMLElement) => void) {
  let tries = 0;
  const tick = () => {
    const el = find();
    if (el instanceof HTMLElement) {
      el.scrollIntoView({behavior: 'smooth', block: 'center'});
      el.focus({preventScroll: true});
      then?.(el);
    } else if (tries++ < 20) window.setTimeout(tick, 150);
  };
  window.setTimeout(tick, 150);
}

const buttonNamed = (name: string) =>
  [...document.querySelectorAll('button')].find(b => b.textContent?.trim() === name || b.getAttribute('aria-label') === name);

// The Settings row in the side menu: the face starts 32 px above it.
const settingsRow = () =>
  [...document.querySelectorAll('.astryx-side-nav button, .astryx-side-nav a')].find(el => el.textContent?.trim() === 'Settings');

export function WalkthroughHost({openAssistant}: {openAssistant: () => void}) {
  const router = useRouter();
  const ui = useUi();
  const mounted = useSyncExternalStore(noSubscription, () => true, () => false);
  if (!mounted) return null; // browser only: the saved state lives in localStorage

  const onBudgets = () => {
    ui.closePanels();
    ui.setCheatSheet(null);
    router.push('/budgets');
  };
  // Requests have their own page (Dave, 2026-12-06).
  const onRequests = (tab: 'review' | 'decided') => {
    ui.closePanels();
    ui.setCheatSheet(null);
    ui.setTab(tab);
    router.push('/requests');
  };

  const showPlace = (id: PlaceId) => {
    switch (id) {
      case 'brief-mode':
        ui.closePanels();
        router.push(`/budgets/new?k=${Date.now()}`); // a fresh key starts it over, even on this page
        return;
      case 'manual-mode':
        ui.closePanels();
        router.push(`/budgets/new?mode=manual&k=${Date.now()}`);
        return;
      case 'suggestions':
        ui.setFilters(noFilters);
        onBudgets();
        return;
      case 'blocked-filter':
        ui.setFilters({...noFilters, status: 'Blocked'});
        onBudgets();
        return;
      case 'needs-review':
        onRequests('review');
        return;
      case 'resolved':
        onRequests('decided');
        return;
      case 'forecast-overall':
        ui.closePanels();
        router.push('/');
        return;
      case 'forecast-budget':
        router.push('/budgets');
        ui.openBudget(sample.id);
        return;
      case 'budget-impact':
        ui.closePanels();
        router.push(`/budgets/${sample.id}/edit`);
        return;
      case 'cheat-sheet':
        onBudgets();
        ui.setCheatSheet('breakdown');
        return;
      case 'ai-chat':
        openAssistant();
        focusLater(() => document.querySelector('[role="complementary"] textarea'));
        return;
      case 'phone-agent':
        onRequests('review');
        // Opens the Call agent dialog itself, through its own button on Needs review.
        focusLater(() => buttonNamed('Review via call'), el => el.click());
        return;
    }
  };

  return (
    <Walkthrough
      steps={walkthroughSteps}
      storageKey="pacellm:walkthrough"
      onShowPlace={showPlace}
      avatarSrc="/walkthrough/dave.svg"
      badgeAfterMs={45_000}
      startAbove={settingsRow}
    />
  );
}

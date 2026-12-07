'use client';

// What is open on the Budgets page. Kept above the pages so Pace Assistant can work the same
// controls the admin can: tabs, filters, side panels, and drafts handed to the form.
import {Suspense, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode} from 'react';
import {usePathname} from 'next/navigation';
import type {BudgetStatus} from './data';
import type {Draft} from './draft';
import type {BriefInfo} from './brief';
import {defaultSorts, type SortList, type Sorts} from './sorts';

export type Filters = {status: BudgetStatus | null; kind: string; type: string; action: string; query: string};
// The tabs on Requests (Dave, 2026-12-06: requests moved out of Budgets into their own page).
export type Tab = 'review' | 'decided';
// The tabs on Users & groups.
export type PeopleTab = 'users' | 'groups';
// A request Alex answered this session, for the Decided tab. Snoozed requests come back, so they are not listed.
export type Decision = {id: string; outcome: 'Approved' | 'Declined' | 'Snoozed'; at: number};
export type CheatTab = 'glossary' | 'breakdown';
export const noFilters: Filters = {status: null, kind: 'All', type: 'All', action: 'All', query: ''};

type Ui = {
  tab: Tab;
  setTab: (t: Tab) => void;
  peopleTab: PeopleTab;
  setPeopleTab: (t: PeopleTab) => void;
  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;
  sorts: Sorts;
  setSort: (list: SortList, by: string) => void;
  budgetId: string | null;
  budgetOpen: boolean;
  personId: string | null;
  personOpen: boolean;
  openBudget: (id: string) => void;
  openPerson: (id: string) => void;
  closePanels: () => void;
  // Nested panels (Dave, 2026-12-01): View inside a panel opens the next one over it. Back returns to the
  // one before, and so does the browser's Back. Dismiss (X, Escape, the dimmed page) closes them all.
  canGoBack: boolean;
  goBack: () => void;
  dismissPanels: () => void;
  decided: string[];
  decisions: Decision[];
  decide: (id: string, outcome?: Decision['outcome']) => void;
  undecide: (id: string) => void;
  // A draft the assistant prepared for the new-budget form, or changes for the edit form. Read once.
  pendingDraft: PendingDraft | null;
  pendingEdit: {id: string; patch: Partial<Draft>} | null;
  handDraft: (d: PendingDraft | null) => void;
  handEdit: (e: {id: string; patch: Partial<Draft>} | null) => void;
  // The cheat sheet on Budgets: which tab is open, or null when it is closed.
  cheatSheet: CheatTab | null;
  setCheatSheet: (t: CheatTab | null) => void;
};

// The words behind a draft travel with it, so the form shows the same note and reasons as the brief box.
export type PendingDraft = {draft: Partial<Draft>; brief?: BriefInfo};

const Ctx = createContext<Ui | null>(null);

export function UiStore({children}: {children: ReactNode}) {
  const [tab, setTab] = useState<Tab>('review');
  const [peopleTab, setPeopleTab] = useState<PeopleTab>('users');
  const [decisions, setDecisions] = useState<Decision[]>([]);
  const [filters, setAll] = useState<Filters>(noFilters);
  const [sorts, setSorts] = useState<Sorts>(defaultSorts);
  const setSort = useCallback((list: SortList, by: string) => setSorts(x => ({...x, [list]: by})), []);
  const [budgetId, setBudgetId] = useState<string | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [personId, setPersonId] = useState<string | null>(null);
  const [personOpen, setPersonOpen] = useState(false);
  const [decided, setDecided] = useState<string[]>([]);
  const [pendingDraft, handDraft] = useState<PendingDraft | null>(null);
  const [pendingEdit, handEdit] = useState<{id: string; patch: Partial<Draft>} | null>(null);
  const [cheatSheet, setCheatSheet] = useState<CheatTab | null>(null);

  const setFilters = useCallback((patch: Partial<Filters>) => setAll(f => ({...f, ...patch})), []);
  // The open panel, the trail of panels under it, and how many browser history entries the trail added.
  type Panel = {kind: 'budget' | 'person'; id: string};
  const [trail, setTrail] = useState<Panel[]>([]);
  const current = useRef<Panel | null>(null);
  const trailRef = useRef<Panel[]>([]);
  const pushed = useRef(0);
  const ignorePop = useRef(false);

  const show = useCallback((p: Panel | null) => {
    current.current = p;
    setBudgetOpen(p?.kind === 'budget');
    setPersonOpen(p?.kind === 'person');
    if (p?.kind === 'budget') setBudgetId(p.id);
    if (p?.kind === 'person') setPersonId(p.id);
  }, []);
  const setTrailBoth = useCallback((t: Panel[]) => {
    trailRef.current = t;
    setTrail(t);
  }, []);
  const open = useCallback(
    (p: Panel) => {
      const was = current.current;
      if (was && was.kind === p.kind && was.id === p.id) return;
      // Opening from inside a panel nests it; opening from the page starts a new trail.
      setTrailBoth(was ? [...trailRef.current, was] : []);
      if (!was) pushed.current = 0;
      show(p);
      // One browser history entry per panel, so the browser's Back steps back through them, not to another page.
      window.history.pushState(null, '');
      pushed.current += 1;
    },
    [show, setTrailBoth],
  );
  const openBudget = useCallback((id: string) => open({kind: 'budget', id}), [open]);
  const openPerson = useCallback((id: string) => open({kind: 'person', id}), [open]);
  // Closes without touching browser history: for leaving the page, or when the assistant moves on.
  const closePanels = useCallback(() => {
    show(null);
    setTrailBoth([]);
    pushed.current = 0;
  }, [show, setTrailBoth]);
  // The panel before this one, or nothing when this was the first.
  const stepBack = useCallback(() => {
    const t = trailRef.current;
    if (!t.length) {
      show(null);
      pushed.current = 0;
      return;
    }
    setTrailBoth(t.slice(0, -1));
    show(t[t.length - 1]);
    pushed.current = Math.max(0, pushed.current - 1);
  }, [show, setTrailBoth]);
  // The Back button goes through the browser, so it and the browser's Back always agree.
  const goBack = useCallback(() => {
    if (pushed.current > 0) window.history.back();
    else stepBack();
  }, [stepBack]);
  // X, Escape and the dimmed page: close every panel and take their history entries with them.
  const dismissPanels = useCallback(() => {
    const n = pushed.current;
    closePanels();
    if (n > 0) {
      ignorePop.current = true;
      window.history.go(-n);
    }
  }, [closePanels]);
  useEffect(() => {
    const onPop = () => {
      if (ignorePop.current) {
        ignorePop.current = false;
        return;
      }
      if (current.current) stepBack();
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [stepBack]);
  // A new page starts with no trail: the entries the panels added are behind it now (see PathWatch).
  const onNewPage = useCallback(() => {
    pushed.current = 0;
    setTrailBoth([]);
  }, [setTrailBoth]);
  // For the side panel evaluation (scripts/eval-panels.ts): it opens every panel through the same calls a click makes.
  useEffect(() => {
    (window as unknown as {__paceUi?: object}).__paceUi = {openBudget, openPerson, closePanels};
  }, [openBudget, openPerson, closePanels]);
  const decide = useCallback((id: string, outcome: Decision['outcome'] = 'Approved') => {
    setDecided(d => (d.includes(id) ? d : [...d, id]));
    setDecisions(d => [{id, outcome, at: Date.now()}, ...d.filter(x => x.id !== id)]);
  }, []);
  const undecide = useCallback((id: string) => {
    setDecided(d => d.filter(x => x !== id));
    setDecisions(d => d.filter(x => x.id !== id));
  }, []);

  const value = useMemo(
    () => ({tab, setTab, peopleTab, setPeopleTab, filters, setFilters, sorts, setSort, budgetId, budgetOpen, personId, personOpen, openBudget, openPerson, closePanels, canGoBack: trail.length > 0, goBack, dismissPanels, decided, decisions, decide, undecide, pendingDraft, pendingEdit, handDraft, handEdit, cheatSheet, setCheatSheet}),
    [tab, peopleTab, filters, setFilters, sorts, setSort, budgetId, budgetOpen, personId, personOpen, openBudget, openPerson, closePanels, trail, goBack, dismissPanels, decided, decisions, decide, undecide, pendingDraft, pendingEdit, cheatSheet],
  );
  return (
    <Ctx.Provider value={value}>
      {/* usePathname needs a Suspense boundary here, or prerendering pages like /blocked fails. */}
      <Suspense fallback={null}>
        <PathWatch onChange={onNewPage} />
      </Suspense>
      {children}
    </Ctx.Provider>
  );
}

function PathWatch({onChange}: {onChange: () => void}) {
  const path = usePathname();
  useEffect(() => onChange(), [path, onChange]);
  return null;
}

export function useUi(): Ui {
  const ui = useContext(Ctx);
  if (!ui) throw new Error('useUi must be used inside UiStore');
  return ui;
}

'use client';

// What is open on the Budgets page. Kept above the pages so Pace Assistant can work the same
// controls the admin can: tabs, filters, side panels, and drafts handed to the form.
import {createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode} from 'react';
import type {BudgetStatus} from './data';
import type {Draft} from './draft';
import type {BriefInfo} from './brief';

export type Filters = {status: BudgetStatus | null; kind: string; type: string; action: string; query: string};
export type Tab = 'active' | 'review' | 'resolved';
export type CheatTab = 'glossary' | 'breakdown';
export const noFilters: Filters = {status: null, kind: 'All', type: 'All', action: 'All', query: ''};

type Ui = {
  tab: Tab;
  setTab: (t: Tab) => void;
  filters: Filters;
  setFilters: (patch: Partial<Filters>) => void;
  budgetId: string | null;
  budgetOpen: boolean;
  personId: string | null;
  personOpen: boolean;
  openBudget: (id: string) => void;
  openPerson: (id: string) => void;
  closePanels: () => void;
  decided: string[];
  decide: (id: string) => void;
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
  const [tab, setTab] = useState<Tab>('active');
  const [filters, setAll] = useState<Filters>(noFilters);
  const [budgetId, setBudgetId] = useState<string | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [personId, setPersonId] = useState<string | null>(null);
  const [personOpen, setPersonOpen] = useState(false);
  const [decided, setDecided] = useState<string[]>([]);
  const [pendingDraft, handDraft] = useState<PendingDraft | null>(null);
  const [pendingEdit, handEdit] = useState<{id: string; patch: Partial<Draft>} | null>(null);
  const [cheatSheet, setCheatSheet] = useState<CheatTab | null>(null);

  const setFilters = useCallback((patch: Partial<Filters>) => setAll(f => ({...f, ...patch})), []);
  const openBudget = useCallback((id: string) => {
    setPersonOpen(false);
    setBudgetId(id);
    setBudgetOpen(true);
  }, []);
  const openPerson = useCallback((id: string) => {
    setBudgetOpen(false);
    setPersonId(id);
    setPersonOpen(true);
  }, []);
  const closePanels = useCallback(() => {
    setBudgetOpen(false);
    setPersonOpen(false);
  }, []);
  // For the side panel evaluation (scripts/eval-panels.ts): it opens every panel through the same calls a click makes.
  useEffect(() => {
    (window as unknown as {__paceUi?: object}).__paceUi = {openBudget, openPerson, closePanels};
  }, [openBudget, openPerson, closePanels]);
  const decide = useCallback((id: string) => setDecided(d => (d.includes(id) ? d : [...d, id])), []);
  const undecide = useCallback((id: string) => setDecided(d => d.filter(x => x !== id)), []);

  const value = useMemo(
    () => ({tab, setTab, filters, setFilters, budgetId, budgetOpen, personId, personOpen, openBudget, openPerson, closePanels, decided, decide, undecide, pendingDraft, pendingEdit, handDraft, handEdit, cheatSheet, setCheatSheet}),
    [tab, filters, setFilters, budgetId, budgetOpen, personId, personOpen, openBudget, openPerson, closePanels, decided, decide, undecide, pendingDraft, pendingEdit, cheatSheet],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useUi(): Ui {
  const ui = useContext(Ctx);
  if (!ui) throw new Error('useUi must be used inside UiStore');
  return ui;
}

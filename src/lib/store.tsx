'use client';

// The budgets the admin has right now: the mock data plus anything created, edited or deleted in this session.
import {createContext, useCallback, useContext, useMemo, useState, type ReactNode} from 'react';
import {budgets as baseBudgets, type BudgetRow} from './data';
import {refreshRow, resolve, coveredPeople} from './engine';

type Store = {
  budgets: BudgetRow[];
  byId: Map<string, BudgetRow>;
  save: (draft: BudgetRow) => void;
  remove: (id: string) => void;
};

const Ctx = createContext<Store | null>(null);

// After a change, recount the changed budget and any per-user budget that gained or lost people.
function settle(list: BudgetRow[], changed: BudgetRow | null, before: BudgetRow[]): BudgetRow[] {
  const touched = new Set<string>();
  if (changed) {
    touched.add(changed.id);
    for (const id of coveredPeople(changed)) {
      const a = resolve(id, before).budget?.id;
      const z = resolve(id, list).budget?.id;
      if (a !== z) {
        if (a) touched.add(a);
        if (z) touched.add(z);
      }
    }
  }
  return list.map(b => (touched.has(b.id) ? refreshRow(b, list) : b));
}

export function BudgetStore({children}: {children: ReactNode}) {
  const [budgets, setBudgets] = useState<BudgetRow[]>(baseBudgets);

  const save = useCallback((draft: BudgetRow) => {
    setBudgets(before => {
      const exists = before.some(b => b.id === draft.id);
      const list = exists ? before.map(b => (b.id === draft.id ? draft : b)) : [...before, draft];
      return settle(list, draft, before);
    });
  }, []);

  const remove = useCallback((id: string) => {
    setBudgets(before => {
      const gone = before.find(b => b.id === id) ?? null;
      return settle(before.filter(b => b.id !== id), gone, before).filter(b => b.id !== id);
    });
  }, []);

  const value = useMemo(
    () => ({budgets, byId: new Map(budgets.map(b => [b.id, b])), save, remove}),
    [budgets, save, remove],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBudgets(): Store {
  const store = useContext(Ctx);
  if (!store) throw new Error('useBudgets must be used inside BudgetStore');
  return store;
}

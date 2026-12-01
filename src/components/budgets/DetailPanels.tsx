'use client';

// The side panels shared by Budgets and Overview (Dave, 2026-12-01): a budget's details and a
// person's details both slide in over the page, 60% of the middle pane, the rest dimmed.
import {personName} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {SidePanel} from '@/components/SidePanel';
import {BudgetDetail} from './BudgetDetail';
import {PersonDetail} from './PersonDetail';

export function DetailPanels() {
  const ui = useUi();
  const {byId} = useBudgets();
  const budget = ui.budgetId ? (byId.get(ui.budgetId) ?? null) : null;

  return (
    <>
      {ui.budgetOpen && budget && (
        <SidePanel label={`${budget.name} details`} onClose={ui.closePanels}>
          <BudgetDetail
            budget={budget}
            isOpen
            onClose={ui.closePanels}
            onOpenPerson={ui.openPerson}
            variant="panel"
          />
        </SidePanel>
      )}
      {ui.personOpen && ui.personId && (
        <SidePanel label={`${personName(ui.personId)}'s budgets`} onClose={ui.closePanels}>
          <PersonDetail personId={ui.personId} isOpen onClose={ui.closePanels} variant="panel" />
        </SidePanel>
      )}
    </>
  );
}

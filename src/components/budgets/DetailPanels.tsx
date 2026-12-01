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

  // One SidePanel for both kinds (Dave, 2026-12-01): moving from panel to panel swaps the content at once.
  // Only the first panel slides in.
  const person = ui.personOpen ? ui.personId : null;
  const label = budget && ui.budgetOpen ? `${budget.name} details` : person ? `${personName(person)}'s budgets` : null;
  if (!label) return null;
  return (
    <SidePanel label={label} onClose={ui.dismissPanels}>
      {ui.budgetOpen && budget ? (
        <BudgetDetail key={budget.id} budget={budget} isOpen onClose={ui.dismissPanels} onOpenPerson={ui.openPerson} variant="panel" />
      ) : (
        person && <PersonDetail key={person} personId={person} isOpen onClose={ui.dismissPanels} variant="panel" />
      )}
    </SidePanel>
  );
}

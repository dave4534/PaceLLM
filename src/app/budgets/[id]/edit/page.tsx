'use client';

import {use} from 'react';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import {useBudgets} from '@/lib/store';
import {draftFrom} from '@/lib/draft';
import {BudgetEditor} from '@/components/editor/BudgetEditor';

export default function EditBudgetPage({params}: {params: Promise<{id: string}>}) {
  const {id} = use(params);
  const {byId} = useBudgets();
  const budget = byId.get(id);

  if (!budget) {
    return (
      <Layout
        content={
          <LayoutContent padding={6}>
            <EmptyState
              title="This budget no longer exists"
              description="It may have been deleted. People it covered now follow their next budget."
              actions={<Button variant="primary" label="Back to Budgets" href="/budgets" />}
            />
          </LayoutContent>
        }
      />
    );
  }
  return <BudgetEditor key={budget.id} mode="edit" initial={draftFrom(budget)} original={budget} />;
}

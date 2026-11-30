'use client';

import {Suspense, use, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Button} from '@astryxdesign/core/Button';
import type {BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {draftFrom, type Draft} from '@/lib/draft';
import {BudgetEditor} from '@/components/editor/BudgetEditor';

function Form({budget}: {budget: BudgetRow}) {
  const {pendingEdit, handEdit} = useUi();
  // Changes Pace Assistant prepared are filled in, and still need the admin's save.
  const [initial] = useState<Draft>(() => ({
    ...draftFrom(budget),
    ...(pendingEdit?.id === budget.id ? pendingEdit.patch : {}),
  }));
  useEffect(() => {
    if (pendingEdit) handEdit(null);
  }, [pendingEdit, handEdit]);
  return <BudgetEditor mode="edit" initial={initial} original={budget} />;
}

function Edit({id}: {id: string}) {
  const {byId} = useBudgets();
  const k = useSearchParams().get('k') ?? 'form';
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
  return <Form key={`${budget.id}:${k}`} budget={budget} />;
}

export default function EditBudgetPage({params}: {params: Promise<{id: string}>}) {
  const {id} = use(params);
  return (
    <Suspense>
      <Edit id={id} />
    </Suspense>
  );
}

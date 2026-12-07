'use client';

import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {useToast} from '@astryxdesign/core/Toast';
import type {BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';

// Language guidelines, decision 17: name the budget, say where people land, say it can't be undone.
export function DeleteBudgetDialog({
  budget,
  isOpen,
  onClose,
  onDeleted,
}: {
  budget: BudgetRow | null;
  isOpen: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const toast = useToast();
  const {remove} = useBudgets();
  if (!budget) return null;
  const n = budget.people;
  const who = n === 1 ? '1 person' : `${n.toLocaleString('en-US')} people`;
  const body =
    budget.type === 'Shared pool'
      ? `${who} stop counting toward this shared pool. Their own limits stay the same. This can't be undone.`
      : n === 0
        ? `It applies to no one right now. This can't be undone.`
        : `${who} ${n === 1 ? 'falls' : 'fall'} back to their next budget, mostly the org default. This can't be undone.`;

  return (
    <AlertDialog
      isOpen={isOpen}
      onOpenChange={open => !open && onClose()}
      title={`Delete ${budget.name}?`}
      description={body}
      actionLabel="Delete budget"
      onAction={() => {
        remove(budget.id);
        onClose();
        toast({
          body:
            budget.type === 'Shared pool'
              ? `${budget.name} deleted.`
              : `${budget.name} deleted. ${who} moved to their next budget.`,
        });
        onDeleted?.();
      }}
    />
  );
}

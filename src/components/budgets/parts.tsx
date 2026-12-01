'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {BudgetRow, BudgetStatus} from '@/lib/data';
import {personName} from '@/lib/data';
import {EntityAvatar, type AvatarSize} from '../EntityAvatar';

export const barVariant: Record<BudgetStatus | 'Deactivated', 'neutral' | 'success' | 'warning' | 'error'> = {
  'Within budget': 'success',
  'Near limit': 'warning',
  Exceeded: 'error',
  Blocked: 'error',
  'Applies to no one': 'neutral',
  Deactivated: 'neutral',
};

// The picture at the start of a budget row: the person's photo, or the group's or org's circle.
// Drawn by the shared EntityAvatar, so it matches every other avatar in the product.
export function KindMark({budget, size}: {budget: BudgetRow; size?: AvatarSize}) {
  if (budget.kind === 'Person' && budget.personIds[0]) {
    return <EntityAvatar id={budget.personIds[0]} name={personName(budget.personIds[0])} size={size} />;
  }
  if (budget.kind === 'Org-wide') return <EntityAvatar id="org" kind="org" name="Everyone" size={size} />;
  const g = budget.groupIds[0] ?? budget.id;
  return <EntityAvatar id={g} kind="group" name={budget.appliesTo} size={size} />;
}

// Usage bar with the status word and the number, so status never relies on colour alone.
export function Consumed({
  name,
  percent,
  status,
  variant,
  caption,
}: {
  name: string;
  percent: number;
  status?: BudgetStatus | 'Deactivated';
  // A colour from the percentage, when the status word doesn't fit (Dave, 2026-12-01).
  variant?: 'neutral' | 'success' | 'warning' | 'error';
  caption: string;
}) {
  return (
    <VStack gap={1}>
      <ProgressBar
        label={`${name}: ${percent}% consumed`}
        isLabelHidden
        value={Math.min(percent, 100)}
        variant={variant ?? barVariant[status ?? 'Within budget']}
      />
      <Text type="supporting" hasTabularNumbers>
        {caption}
      </Text>
    </VStack>
  );
}

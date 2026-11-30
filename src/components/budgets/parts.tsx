'use client';

import {Avatar} from '@astryxdesign/core/Avatar';
import {Icon} from '@astryxdesign/core/Icon';
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {BudgetRow, BudgetStatus} from '@/lib/data';
import {personName} from '@/lib/data';
import {OrgIcon, PeopleIcon} from '../icons';

export const barVariant: Record<BudgetStatus | 'Deactivated', 'neutral' | 'warning' | 'error'> = {
  'Within budget': 'neutral',
  'Near limit': 'warning',
  Exceeded: 'warning',
  Blocked: 'error',
  'Applies to no one': 'neutral',
  Deactivated: 'neutral',
};

// The little picture at the start of a row: a face for a person, a glyph for a group or the whole org.
export function KindMark({budget}: {budget: BudgetRow}) {
  if (budget.kind === 'Person' && budget.personIds[0]) {
    return <Avatar name={personName(budget.personIds[0])} size="sm" tooltip={false} />;
  }
  return <Icon icon={budget.kind === 'Org-wide' ? OrgIcon : PeopleIcon} color="secondary" />;
}

// Usage bar with the status word and the number, so status never relies on colour alone.
export function Consumed({
  name,
  percent,
  status,
  caption,
}: {
  name: string;
  percent: number;
  status: BudgetStatus | 'Deactivated';
  caption: string;
}) {
  return (
    <VStack gap={1}>
      <ProgressBar
        label={`${name}: ${percent}% consumed`}
        isLabelHidden
        value={Math.min(percent, 100)}
        variant={barVariant[status]}
      />
      <Text type="supporting" hasTabularNumbers>
        {caption}
      </Text>
    </VStack>
  );
}

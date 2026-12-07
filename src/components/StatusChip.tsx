'use client';

import {Token} from '@astryxdesign/core/Token';
import type {BudgetStatus} from '@/lib/data';
import {ChipIcon} from '@/components/chip';
import {BlocksFirstIcon, CheckCircleIcon, InfoIcon, WarningIcon} from '@/components/icons';

// The Status column on Users and Groups (Dave, 2026-12-07). The word always shows, so status never relies on colour,
// and the colours follow the usage bars: gray within budget, orange near the limit, red past it.
const look: Record<BudgetStatus, {color: 'gray' | 'orange' | 'red'; icon: typeof WarningIcon}> = {
  'Within budget': {color: 'gray', icon: CheckCircleIcon},
  'Near limit': {color: 'orange', icon: WarningIcon},
  Exceeded: {color: 'red', icon: WarningIcon},
  Blocked: {color: 'red', icon: BlocksFirstIcon},
  'Applies to no one': {color: 'gray', icon: InfoIcon},
};

// Worst first, for a group that holds several budgets and for sorting.
export const statusRank: Record<BudgetStatus, number> = {Blocked: 3, Exceeded: 2, 'Near limit': 1, 'Within budget': 0, 'Applies to no one': -1};

export function StatusChip({status}: {status: BudgetStatus}) {
  const l = look[status];
  return <Token size="sm" color={l.color} icon={<ChipIcon icon={l.icon} />} label={status} />;
}

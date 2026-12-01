'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {BudgetRow} from '@/lib/data';
import {usageVariant} from '@/lib/status-colors';
import {personName} from '@/lib/data';
import {EntityAvatar, type AvatarSize} from '../EntityAvatar';


// The picture at the start of a budget row: the person's photo, or the group's or org's circle.
// Drawn by the shared EntityAvatar, so it matches every other avatar in the product.
export function KindMark({budget, size}: {budget: BudgetRow; size?: AvatarSize}) {
  // One person's own limit (an override) is a limit, not the person: the glyph circle, not their photo.
  if (budget.kind === 'Person' && budget.personIds[0]) {
    return <EntityAvatar id={budget.id} kind="limit" name={personName(budget.personIds[0])} size={size} />;
  }
  if (budget.agentIds?.[0]) return <EntityAvatar id={budget.agentIds[0]} kind="agent" name={budget.appliesTo} size={size} />;
  if (budget.kind === 'Org-wide') return <EntityAvatar id="org" kind="org" name="Everyone" size={size} />;
  const g = budget.groupIds[0] ?? budget.id;
  return <EntityAvatar id={g} kind="group" name={budget.appliesTo} size={size} />;
}

export {usageCaption, USAGE_CAPTION_MAX} from '@/lib/status-colors';

// Usage bar with the status word and the number, so status never relies on colour alone.
// Its colour comes from the percentage only (usageVariant), never from a status.
export function Consumed({
  name,
  percent,
  caption,
}: {
  name: string;
  percent: number;
  caption: string;
}) {
  return (
    <VStack gap={1}>
      <ProgressBar
        label={`${name}: ${percent}% consumed`}
        isLabelHidden
        value={Math.min(percent, 100)}
        variant={usageVariant(percent)}
      />
      <Text type="supporting" hasTabularNumbers>
        {caption}
      </Text>
    </VStack>
  );
}

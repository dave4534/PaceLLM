'use client';

// One suggested budget under "Suggested rules" on New budget. Every card there is this component,
// fed by budgetSuggestions() in src/lib/suggestions.ts, so they all look and read the same.
// Composed from Astryx parts (listed in docs/composed-parts.md): who it is for, the amount in large type,
// a chip for each setting, then a light gray note with one solid blue sparkle saying why it is suggested.
import {ClickableCard} from '@astryxdesign/core/ClickableCard';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Icon} from '@astryxdesign/core/Icon';
import {usd} from '@/lib/format';
import type {BudgetSuggestion} from '@/lib/suggestions';
import {EntityAvatar} from '../EntityAvatar';
import {ChipIcon} from '../chip';
import {ActionIcon, BellIcon, PerUserIcon, SparkleSoloFillIcon} from '../icons';

export function BudgetSuggestionCard({suggestion: s, onUse}: {suggestion: BudgetSuggestion; onUse: (s: BudgetSuggestion) => void}) {
  return (
    <ClickableCard label={`Use suggestion: ${usd(s.limit)} a month for ${s.name}`} onClick={() => onUse(s)} padding={6} height="100%">
      <VStack gap={4} height="100%" vAlign="between">
        <VStack gap={4}>
          <HStack gap={3} vAlign="center">
            <EntityAvatar id={s.target.id} name={s.name} kind={s.target.kind} />
            <VStack gap={0}>
              <Text weight="semibold" maxLines={1}>
                {s.name}
              </Text>
              <Text type="supporting" color="secondary" maxLines={1}>
                {s.detail}
              </Text>
            </VStack>
          </HStack>
          <VStack gap={2}>
            <HStack gap={2} vAlign="center">
              <Text type="display-3">{usd(s.limit)}</Text>
              <Text color="secondary">a month</Text>
            </HStack>
            <HStack gap={1} wrap="wrap">
              {s.target.kind !== 'person' && <Token size="sm" icon={<ChipIcon icon={PerUserIcon} />} label={s.target.kind === 'agent' ? 'Agent' : s.type} />}
              <Token size="sm" icon={<ChipIcon icon={ActionIcon} />} label={s.action} />
              <Token size="sm" icon={<ChipIcon icon={BellIcon} />} label={`Alert at ${s.alertPercent}%`} />
            </HStack>
          </VStack>
        </VStack>
        <Card variant="muted" padding={3}>
          <HStack gap={2} vAlign="start">
            <Icon icon={SparkleSoloFillIcon} size="sm" color="blue" />
            <Text>{s.why}</Text>
          </HStack>
        </Card>
      </VStack>
    </ClickableCard>
  );
}

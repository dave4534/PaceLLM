'use client';

import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {forecastOf, type BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {usd} from '@/lib/format';
import {InfoIcon, RepeatIcon, SparkleIcon, WarningIcon} from '../icons';

type Suggestion = {
  budget: BudgetRow;
  icon: typeof InfoIcon;
  title: string;
  body: string;
  primary: string;
  secondary: string;
};

// Built from the mock data for now. Next step: Pace Assistant writes these from live usage.
function suggestionsFrom(rows: BudgetRow[]): Suggestion[] {
  const out: Suggestion[] = [];
  for (const b of rows.filter(r => r.type === 'Shared' && r.kind === 'Group')) {
    const f = forecastOf(b);
    if (b.status === 'Blocked') {
      out.push({
        budget: b,
        icon: WarningIcon,
        title: `${b.name} ran out ${f.ranOut ?? 'this month'}`,
        body: `${b.people} people are blocked until Dec 1. ${usd(f.neededUsd)} would have covered the month.`,
        primary: 'Review change',
        secondary: 'Dismiss',
      });
    } else if (b.status === 'Exceeded') {
      out.push({
        budget: b,
        icon: RepeatIcon,
        title: `${b.name} is at ${b.consumedPercent}%`,
        body: `It's on Monitor, so nothing stops it. Raise the limit or switch to Block.`,
        primary: 'Raise limit',
        secondary: 'Switch to Block',
      });
    } else if (b.status === 'Near limit') {
      out.push({
        budget: b,
        icon: InfoIcon,
        title: `${b.name} is at ${b.consumedPercent}%`,
        body: `${b.people} people share it. At this pace it ends the month near ${usd(f.projectedUsd)} of ${usd(b.limitUsd)}.`,
        primary: 'Review change',
        secondary: 'Dismiss',
      });
    }
  }
  return out.slice(0, 3);
}

export function SuggestedActions({onOpen}: {onOpen: (b: BudgetRow) => void}) {
  const {budgets} = useBudgets();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const items = suggestionsFrom(budgets).filter(s => !dismissed.includes(s.budget.id));
  if (items.length === 0) return null;

  return (
    <Card>
      <VStack gap={4}>
        <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
          <HStack gap={2} vAlign="center">
            <Icon icon={SparkleIcon} color="accent" />
            <Heading level={2}>Suggested actions</Heading>
          </HStack>
          <Text type="supporting" color="secondary">
            Shared group budgets · from this month&apos;s usage
          </Text>
        </HStack>
        <Grid columns={{minWidth: 240}} gap={3}>
          {items.map(s => (
            <Card key={s.budget.id} variant="muted">
              <VStack gap={3} height="100%" vAlign="between">
                <VStack gap={2}>
                  <Icon icon={s.icon} color="secondary" />
                  <Heading level={3}>{s.title}</Heading>
                  <Text color="secondary">{s.body}</Text>
                </VStack>
                <HStack gap={2} wrap="wrap">
                  <Button variant="primary" label={s.primary} onClick={() => onOpen(s.budget)} />
                  <Button
                    label={s.secondary}
                    onClick={() =>
                      s.secondary === 'Dismiss'
                        ? setDismissed([...dismissed, s.budget.id])
                        : onOpen(s.budget)
                    }
                  />
                </HStack>
              </VStack>
            </Card>
          ))}
        </Grid>
      </VStack>
    </Card>
  );
}

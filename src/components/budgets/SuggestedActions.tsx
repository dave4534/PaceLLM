'use client';

import {useToast} from '@astryxdesign/core/Toast';
import {useState} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {forecastOf, type BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {usd} from '@/lib/format';
import {FlagIcon, InfoIcon, SparkleIcon, SparkleSoloFillIcon, WarningIcon} from '../icons';
import {ChipIcon} from '../chip';

// The rules every suggested action follows (Dave, 2026-11-30).
export const MAX_SUGGESTIONS = 4;
export const TITLE_MAX = 35; // the bold line is a call to action
export const BODY_MAX = 65; // the supporting line

type Level = 'info' | 'warning' | 'critical';

// The chip at the top of a card: a solid colour, an icon and one word. Never colour alone.
const levels: Record<Level, {label: string; color: 'gray' | 'orange' | 'red'; icon: typeof InfoIcon}> = {
  info: {label: 'Info', color: 'gray', icon: InfoIcon},
  warning: {label: 'Warning', color: 'orange', icon: WarningIcon},
  critical: {label: 'Critical', color: 'red', icon: FlagIcon},
};

export type Suggestion = {
  id: string;
  level: Level;
  title: string;
  body: string;
  primary: string;
  onPrimary: () => void;
};

// Keeps a line inside its limit. The templates below are written to fit; this is the safety net.
function fit(text: string, max: number): string {
  return text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`;
}

// "Raise Platform squad's limit", or a shorter form when the group's name is long.
function cta(verb: string, b: BudgetRow): string {
  const long = `${verb} ${b.appliesTo}'s limit`;
  return long.length <= TITLE_MAX ? long : `${verb} this group's limit`;
}

// The one parent for every suggested action. Scrolled, it folds to the call to action and its buttons.
export function SuggestionCard({
  suggestion: s,
  isCompact,
  onRemindLater,
  look = 'card',
}: {
  suggestion: Suggestion;
  isCompact: boolean;
  look?: SuggestionLook;
  onRemindLater: () => void;
}) {
  const level = levels[s.level];
  const fold = isCompact ? 'pace-fold pace-fold-closed' : 'pace-fold';
  return (
    <Card variant={look === 'white' ? undefined : 'muted'} height="100%">
      <VStack gap={0} height="100%" vAlign="between">
        <VStack gap={0}>
          <VStack className={fold}>
            <HStack paddingBlockEnd={2}>
              <Token size="sm" color={level.color} icon={<ChipIcon icon={level.icon} />} label={level.label} />
            </HStack>
          </VStack>
          <Heading level={3}>{fit(s.title, TITLE_MAX)}</Heading>
          <VStack className={fold}>
            <VStack paddingBlockStart={1}>
              <Text color="secondary">{fit(s.body, BODY_MAX)}</Text>
            </VStack>
          </VStack>
        </VStack>
        <HStack gap={2} wrap="wrap" paddingBlockStart={3}>
          <Button variant="primary" size="sm" label={s.primary} onClick={s.onPrimary} />
          {/* Remind me later (Dave, 2026-12-01): hides the card for now instead of dismissing it for good. */}
          <Button size="sm" label="Remind me later" onClick={onRemindLater} />
        </HStack>
      </VStack>
    </Card>
  );
}

// Built from the mock data for now. Next step: Pace Assistant writes these from live usage.
function suggestionsFrom(rows: BudgetRow[], onOpen: (b: BudgetRow) => void): Suggestion[] {
  const out: Suggestion[] = [];
  const shared = rows.filter(r => r.type === 'Shared' && r.kind === 'Group');
  const add = (b: BudgetRow, level: Level, title: string, body: string) =>
    out.push({id: b.id, level, title, body, primary: 'Review', onPrimary: () => onOpen(b)});

  for (const b of shared) {
    const f = forecastOf(b);
    if (b.status === 'Blocked') {
      add(b, 'critical', cta('Raise', b), `${b.people} people are blocked until Dec 1. ${usd(f.neededUsd)} would cover it.`);
    } else if (b.status === 'Exceeded') {
      add(b, 'warning', cta('Raise', b), `At ${b.consumedPercent}% on Monitor, so nothing stops the spending.`);
    } else if (b.status === 'Near limit') {
      add(b, 'warning', cta('Raise', b), `At ${b.consumedPercent}%, shared by ${b.people} people. On pace for ${usd(f.projectedUsd)}.`);
    }
  }
  // Most serious first.
  const rank: Record<Level, number> = {critical: 0, warning: 1, info: 2};
  out.sort((a, z) => rank[a.level] - rank[z.level]);

  // Then the quiet ones: group budgets with the most room left, shared ones first.
  const quiet = rows
    .filter(b => b.kind === 'Group' && b.status === 'Within budget' && b.people > 1)
    .sort((a, z) => Number(z.type === 'Shared') - Number(a.type === 'Shared') || a.consumedPercent - z.consumedPercent);
  for (const b of quiet) {
    if (out.length >= MAX_SUGGESTIONS) break;
    add(
      b,
      'info',
      cta('Lower', b),
      b.type === 'Shared'
        ? `Only ${b.consumedPercent}% consumed. ${usd(b.limitUsd - b.consumedUsd)} went unused this month.`
        : `No one is past ${b.consumedPercent}%. The limit may be higher than needed.`,
    );
  }
  return out.slice(0, MAX_SUGGESTIONS);
}

// Two looks while Dave compares them (2026-12-01). 'card': gray cards inside one white card.
// 'white': white cards straight on the page, as wide as the tabs card below, with a smaller title.
export type SuggestionLook = 'card' | 'white';

export function SuggestedActions({onOpen, look = 'card'}: {onOpen: (b: BudgetRow) => void; look?: SuggestionLook}) {
  const {budgets} = useBudgets();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const toast = useToast();
  const items = suggestionsFrom(budgets, onOpen).filter(s => !dismissed.includes(s.id));
  if (items.length === 0) return null;

  const white = look === 'white';
  const body = (
    <VStack gap={white ? 3 : 4}>
      {/* Title, with one line under it on where the suggestions come from (Dave, 2026-12-01). */}
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          {white ? <Icon icon={SparkleSoloFillIcon} size="sm" style={{color: 'var(--color-data-blue-3)'}} /> : <Icon icon={SparkleIcon} color="accent" />}
          <Heading level={white ? 3 : 2} weight={white ? 'semibold' : undefined}>
            Suggested actions
          </Heading>
        </HStack>
        <Text color="secondary">Prioritized suggestions based on recent usage.</Text>
      </VStack>
      {/* Up to four cards in one row, together as wide as the container. */}
      <Grid columns={{minWidth: 170, max: MAX_SUGGESTIONS, repeat: 'fit'}} gap={3}>
        {items.map(s => (
          <SuggestionCard
            key={s.id}
            suggestion={s}
            isCompact={false}
            look={look}
            onRemindLater={() => {
              setDismissed([...dismissed, s.id]);
              toast({body: "Hidden for now. We'll remind you tomorrow."});
            }}
          />
        ))}
      </Grid>
    </VStack>
  );
  return white ? body : <Card>{body}</Card>;
}

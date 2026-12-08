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
import {groupConsumed, groups, leftCompany, people, requests, type BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {useAgentRules, type AgentRules, type SuggestedRule} from '@/lib/agent-rules';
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

// Each card is a pattern the system noticed over time that no single request shows (Dave, 2026-12-02).
// Built from the mock data for now. Next step: Pace Assistant writes these from live usage.
//  1. Small asks Alex keeps approving by hand: suggest an agent rule so the agent approves them alone.
//  2. People who left but still hold limits: suggest an agent rule to clean up after people leave.
//  3. A group budget that sits mostly unused: suggest lowering it.
//  4. A shared pool over its limit every month: suggest raising it.
export function suggestionsFrom(
  rows: BudgetRow[],
  onOpen: (b: BudgetRow) => void,
  onRules: (rule: AgentRuleSuggestion) => void,
  rules: AgentRules,
): Suggestion[] {
  const out: Suggestion[] = [];

  // 1. Data science asks under $50 that reached Alex. When Alex approved every one, the agent could have.
  const ds = groups.get('g_datasci')?.name ?? 'Data science';
  const small = requests.filter(
    r => r.amount_usd < 50 && people.get(r.requester)?.department === ds && (r as {decided_by?: string}).decided_by === 'p_alex',
  );
  const approved = small.filter(r => r.status === 'approved_by_admin');
  if (!rules.smallAsksOn && small.length >= 5 && approved.length === small.length) {
    const since = new Date(`${[...small].sort((a, z) => a.created_at.localeCompare(z.created_at))[0].created_at}T00:00:00Z`);
    const month = since.toLocaleString('en-US', {month: 'short', timeZone: 'UTC'});
    out.push({
      id: 'rule-small-asks',
      level: 'info',
      title: 'Auto-approve asks under $50',
      body: `You approved all ${small.length} from ${ds} since ${month}, one by one.`,
      primary: 'Review',
      onPrimary: () => onRules('small-asks'),
    });
  }

  // 2. People who left this month but stay in their groups, so their limits still sit there.
  if (!rules.cleanupOn && leftCompany.count >= 5) {
    out.push({
      id: 'rule-left-company',
      level: 'warning',
      title: 'Clean up after people leave',
      body: `${leftCompany.count} people left, but still hold ${usd(leftCompany.limits_usd)} of limits.`,
      primary: 'Review',
      onPrimary: () => onRules('left-company'),
    });
  }

  // 3. The group budget with the most room left, where no one came close to the limit.
  const quiet = rows
    .filter(b => b.kind === 'Group' && b.status === 'Within budget' && b.people > 1 && b.consumedPercent < 60)
    .sort((a, z) => Number(z.type === 'Shared pool') - Number(a.type === 'Shared pool') || a.consumedPercent - z.consumedPercent);
  for (const b of quiet.slice(0, 1)) {
    const add = (level: Level, title: string, body: string) =>
      out.push({id: b.id, level, title, body, primary: 'Review', onPrimary: () => onOpen(b)});
    add(
      'info',
      cta('Lower', b),
      b.type === 'Shared pool'
        ? `Only ${b.consumedPercent}% consumed. ${usd(b.limitUsd - b.consumedUsd)} went unused this month.`
        : `No one is past ${b.consumedPercent}%. The limit may be higher than needed.`,
    );
  }

  // Most serious first.
  const rank: Record<Level, number> = {critical: 0, warning: 1, info: 2};
  out.sort((a, z) => rank[a.level] - rank[z.level]);

  // 4. A shared pool over its limit month after month (Dave, 2026-12-08: the fourth card, on the right).
  // One month over is news; every month over says the limit is set too low for how the group works.
  const months = ['2026-08', '2026-09', '2026-10', '2026-11'] as const;
  const hot = rows
    .filter(b => b.kind === 'Group' && b.type === 'Shared pool' && b.groupIds.length === 1)
    .map(b => ({b, pct: months.map(m => Math.floor((groupConsumed(b.groupIds[0], m) / b.limitUsd) * 100))}))
    .filter(x => x.pct.every(p => p >= 100))
    .sort((a, z) => Math.min(...z.pct) - Math.min(...a.pct));
  for (const {b, pct} of hot.slice(0, 1)) {
    out.push({
      id: `raise-${b.id}`,
      level: 'warning',
      title: cta('Raise', b),
      body: `Over its limit ${pct.length} months running, ${Math.min(...pct)}% to ${Math.max(...pct)}% consumed.`,
      primary: 'Review',
      onPrimary: () => onOpen(b),
    });
  }
  return out.slice(0, MAX_SUGGESTIONS);
}

// The agent rules a suggestion can lead to, opened in the Agent rules window. Once a rule is on, its card goes.
type AgentRuleSuggestion = SuggestedRule;

// Two looks while Dave compares them (2026-12-01). 'card': gray cards inside one white card.
// 'white': white cards straight on the page, as wide as the tabs card below, with a smaller title.
export type SuggestionLook = 'card' | 'white';

export function SuggestedActions({
  onOpen,
  onRules,
  look = 'card',
}: {
  onOpen: (b: BudgetRow) => void;
  onRules?: (rule: AgentRuleSuggestion) => void;
  look?: SuggestionLook;
}) {
  const {budgets} = useBudgets();
  const [dismissed, setDismissed] = useState<string[]>([]);
  const toast = useToast();
  const {rules, openDialog} = useAgentRules();
  const items = suggestionsFrom(budgets, onOpen, onRules ?? openDialog, rules).filter(s => !dismissed.includes(s.id));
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

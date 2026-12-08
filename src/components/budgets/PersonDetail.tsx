'use client';

import {DetailHeader} from './DetailHeader';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Button} from '@astryxdesign/core/Button';
import {NavButton} from '@/components/NavButton';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, pixel, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {useToast} from '@astryxdesign/core/Toast';
import {alertSentTo, firstName, people, personName, type BudgetRow} from '@/lib/data';
import {leftToSpend, viewPerson} from '@/lib/engine';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {personConsumption} from '@/lib/forecast';
import {resumesIn} from '@/lib/overview';
import {limitSource, unusableLeft} from '@/lib/explain';
import {PanelConsumption} from './PanelParts';
import {percent, tokens, usd} from '@/lib/format';
import {ChevronIcon, InfoIcon, SlackIcon, WarningIcon} from '../icons';
import {Consumed} from './parts';
import {UsageCell} from '@/components/UsageCell';
import {EntityAvatar} from '@/components/EntityAvatar';

// The fixed order from Policy logic.md: the first level that has a limit wins.
export const ORDER = ['Override: highest', 'Hard cap: lowest', 'Group: highest', 'Org default'];

function levelOf(b: BudgetRow): number {
  if (b.source === 'override') return 1;
  if (b.hardCap) return 2;
  if (b.source === 'group') return 3;
  return 4;
}

// The chip names the row's level in the same words as the strip above the table (Dave, 2026-12-08): three group
// budgets are all "Group", one level, not priorities 1, 2 and 3.
function tagOf(b: BudgetRow): string {
  if (b.source === 'override') return 'Override';
  if (b.source === 'default') return 'Org default';
  return b.hardCap ? 'Hard cap' : 'Group';
}

type OwnRow = {id: string; level: number; budget: BudgetRow; applies: boolean; consumed: number};
type SharedRow = {id: string; budget: BudgetRow; first: boolean};

export function PersonDetail({
  personId,
  isOpen,
  onClose,
  variant = 'page',
}: {
  personId: string | null;
  isOpen: boolean;
  onClose: () => void;
  variant?: 'page' | 'panel';
}) {
  const toast = useToast();
  const {budgets} = useBudgets();
  const ui = useUi();
  if (!personId || !isOpen) return null;
  const active = people.get(personId)?.status !== 'deactivated';
  const s = active ? viewPerson(personId, budgets) : null;
  const eff = s?.budget ?? undefined;
  const name = personName(personId);
  const who = firstName(personId);

  const header = (
    <DetailHeader
      title={name}
      subtitle={people.get(personId)?.title ?? 'Person'}
      action={
        // The person's Slack profile. A prototype: it says where it would go.
        <Button label="View profile" icon={<Icon icon={SlackIcon} />} tooltip={`Open ${name}'s Slack profile`} onClick={() => toast({body: `Opens ${name}'s profile in Slack.`})} />
      }
      startContent={<EntityAvatar id={personId} name={name} size="lg" />}
      onClose={onClose}
      variant={variant}
    />
  );

  if (!s || !eff) {
    return (
        <Layout
          header={header}
          content={
            <LayoutContent padding={6}>
              <Text>{name} has left the company. No budget applies. Past usage stays in reports.</Text>
            </LayoutContent>
          }
        />
    );
  }

  const consumed = s.consumedUsd;
  const left = Math.max(eff.limitUsd - consumed, 0);
  const action = eff.action;
  // "Near limit" is only shown once an alert was really sent to this person.
  const alertSent = alertSentTo(personId, eff.id);
  // Who stops them, in words (Dave, 2026-12-01): their own limit is "the per-user limit", never their own name.
  const blockers = s.blocking.map(b => (b.id === eff.id ? 'the per-user limit' : b.name));
  const blockedBy = `Blocked by ${blockers.join(' and ') || 'the per-user limit'}`;
  const banner =
    s.status === 'Blocked'
      ? {variant: 'red' as const, icon: WarningIcon, text: `${blockedBy}. Access resumes ${resumesIn}.`}
      : s.status === 'Exceeded'
        ? {variant: 'red' as const, icon: WarningIcon, text: `Over the limit at ${s.consumedPercent}%. Monitor only, so access continues.`}
        : s.status === 'Near limit' && alertSent
          ? {variant: 'orange' as const, icon: WarningIcon, text: `Near the limit at ${s.consumedPercent}%. ${who} got the ${alertSent.at_percent}% alert.`}
          : null;

  // Only the limits this person really has, in the order they apply (Dave, 2026-12-01). No empty rows for levels
  // they lack. No Priority numbers (Dave, 2026-12-08): the chip under each name says its level, as the strip does.
  // The winner is always first: within the Group level the highest wins, within Hard cap the lowest (resolve()).
  const own: OwnRow[] = [
    {id: eff.id, level: levelOf(eff), budget: eff, applies: true, consumed},
    ...s.replaced.map(b => ({id: b.id, level: levelOf(b), budget: b, applies: false, consumed})),
  ];
  const source = limitSource(personId, s, eff);
  const stuck = unusableLeft(personId, s, eff);
  // The shared pool that leaves less to spend than the per-user limit, if any: it gets its own bar in the card.
  const spend = leftToSpend(s);
  const pool = spend.by && spend.by.id !== eff.id ? spend.by : null;

  const shared: SharedRow[] = s.shared.map(b => ({id: b.id, budget: b, first: s.blocksFirst?.id === b.id}));

  const ownColumns: TableColumn<OwnRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(2.2, {minWidth: 130}),
      renderCell: r => (
          // The name, then its chips on a row of their own (Dave, 2026-12-01).
          <VStack gap={1}>
            <Text weight={r.applies ? 'semibold' : 'normal'} color={r.applies ? 'primary' : 'secondary'}>
              {r.budget.name}
            </Text>
            <HStack gap={1} vAlign="center" wrap="wrap">
              {/* The org default's name already says its level, so it gets no chip that repeats it. */}
              {tagOf(r.budget) !== r.budget.name && <Token size="sm" label={tagOf(r.budget)} />}
              {r.applies && s.blocksFirst?.id === r.budget.id && <Token size="sm" color="red" label="Blocks first" />}
            </HStack>
            {!r.applies && (
              <Text type="supporting" color="secondary">
                Replaced by {eff.source === 'override' ? `${who}'s override` : eff.name}
              </Text>
            )}
          </VStack>
        ),
    },
    {
      key: 'consumed',
      header: 'Consumed',
      width: proportional(2, {minWidth: 130}),
      renderCell: r => (
          // A replaced limit doesn't apply, so its bar is muted gray, not an alarm (Dave, 2026-12-08).
          <UsageCell name={r.budget.name} percent={percent(r.consumed, r.budget.limitUsd)} isReplaced={!r.applies} />
        ),
    },
    // A View button to the right of each bar, as on the Overview (Dave, 2026-12-01).
    {
      key: 'view',
      header: '',
      width: pixel(96),
      // No View on the person's own limit: it only opens a panel about this same limit (Dave, 2026-12-01).
      renderCell: r => {
        const b = r.budget;
        const ownLimit = b.source === 'override' && b.personIds.length === 1 && b.personIds[0] === personId;
        return ownLimit ? null : <Button size="sm" label="View" tooltip={`View ${b.name}`} onClick={() => ui.openBudget(b.id)} />;
      },
    },
  ];

  const sharedColumns: TableColumn<SharedRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(2.8, {minWidth: 210}),
      renderCell: r => (
        // No "Shared pool" chip: the section already says these are shared (Dave, 2026-12-01).
        <VStack gap={1}>
          <Text weight="semibold">{r.budget.name}</Text>
          {r.first && (
            <HStack>
              <Token size="sm" color="red" label="Blocks first" />
            </HStack>
          )}
        </VStack>
      ),
    },
    {
      key: 'consumed',
      header: 'Consumed',
      width: proportional(2, {minWidth: 130}),
      renderCell: r => (
        <UsageCell name={r.budget.name} percent={r.budget.consumedPercent} />
      ),
    },
    // A View button to the right of each bar, as on the Overview (Dave, 2026-12-01).
    {
      key: 'view',
      header: '',
      width: pixel(96),
      renderCell: r => <Button size="sm" label="View" tooltip={`View ${r.budget.name}`} onClick={() => ui.openBudget(r.budget.id)} />,
    },
  ];

  return (
      <Layout
        header={header}
        content={
          <LayoutContent padding={6}>
            <VStack gap={6} maxWidth={880}>
              <PanelConsumption name={name} series={personConsumption(personId, budgets)} />
              <Card>
                <VStack gap={3}>
                  {/* Same heading as Consumption, Per-user limit and Shared pools (Dave, 2026-12-01). */}
                  <Heading level={2}>Effective budget</Heading>
                  {/* Same inline banner as Overall consumption on Overview, in the status colour. */}
                  {banner && (
                    <Card variant={banner.variant} padding={3}>
                      <HStack gap={2} vAlign="center">
                        <Icon icon={banner.icon} />
                        <Text weight="medium">{banner.text}</Text>
                      </HStack>
                    </Card>
                  )}
                  {/* What the person can really spend, first (Dave, 2026-12-08, option A): the tightest of the money
                      left on the per-user limit and on every shared pool that blocks. Below it, the limit or limits that set it. */}
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="display-3" hasTabularNumbers>
                      {usd(spend.usd)}
                    </Text>
                    <Text color="secondary">left to spend this month</Text>
                  </HStack>
                  {stuck && <Text>{stuck}</Text>}
                  <VStack gap={1}>
                    <Text weight="semibold">
                      Per-user limit: {usd(eff.limitUsd)} per month (≈ {tokens(eff.limitUsd)} tokens) · {action}
                    </Text>
                    {/* Where the amount comes from (Dave, 2026-12-08). */}
                    <Text color="secondary">{source}</Text>
                  </VStack>
                  <Consumed
                    name={`${name}'s effective budget`}
                    percent={s.consumedPercent}
                    caption={`${usd(consumed)} of ${usd(eff.limitUsd)} consumed · ${usd(left)} left · Resets Dec 1`}
                  />
                  {pool && (
                    <>
                      <Text weight="semibold">
                        {pool.name}: {usd(pool.limitUsd)} for {pool.people.toLocaleString('en-US')} people · {pool.action}
                      </Text>
                      <Consumed
                        name={pool.name}
                        percent={pool.consumedPercent}
                        caption={`${usd(pool.consumedUsd)} of ${usd(pool.limitUsd)} consumed · ${usd(Math.max(pool.limitUsd - pool.consumedUsd, 0))} left · Resets Dec 1`}
                      />
                    </>
                  )}
                </VStack>
              </Card>

              <Card>
              <VStack gap={3}>
                <VStack gap={1}>
                  <HStack gap={1} vAlign="center">
                    <Heading level={2}>Per-user limit</Heading>
                    <Button
                      variant="ghost"
                      size="sm"
                      isIconOnly
                      icon={<Icon icon={InfoIcon} />}
                      label="About per-user limit"
                      tooltip="The first level with a limit wins and replaces the rest."
                    />
                  </HStack>
                  <Text color="secondary">Only one applies</Text>
                </VStack>
                <HStack gap={1} vAlign="center" wrap="wrap">
                  {ORDER.map((label, i) => (
                    <HStack key={label} gap={1} vAlign="center">
                      <Token
                        size="sm"
                        color={levelOf(eff) === i + 1 ? 'blue' : 'default'}
                        label={label}
                        description={levelOf(eff) === i + 1 ? 'This level applies' : undefined}
                      />
                      {i < ORDER.length - 1 && <Icon icon={ChevronIcon} size="xsm" color="tertiary" />}
                    </HStack>
                  ))}
                </HStack>
                <Table data={own} columns={ownColumns} idKey="id" />
              </VStack>
              </Card>

              {shared.length > 0 && (
                <Card>
                <VStack gap={3}>
                  <VStack gap={1}>
                    <HStack gap={1} vAlign="center">
                      <Heading level={2}>Shared pools</Heading>
                      <Button
                        variant="ghost"
                        size="sm"
                        isIconOnly
                        icon={<Icon icon={InfoIcon} />}
                        label="About shared pools"
                        tooltip={`${who}'s usage counts toward every shared pool of their groups, on top of their per-user limit.`}
                      />
                    </HStack>
                    <Text color="secondary">All apply at once</Text>
                  </VStack>
                  <Table data={shared} columns={sharedColumns} idKey="id" />
                </VStack>
                </Card>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          // No Add override in side panels (Dave, 2026-12-01). A footer only when the person has an override to edit.
          eff.source === 'override' ? (
            <LayoutFooter hasDivider padding={4}>
              <HStack hAlign="end" gap={2} wrap="wrap">
                <NavButton variant="primary" label="Edit budget" href={`/budgets/${eff.id}/edit`} />
              </HStack>
            </LayoutFooter>
          ) : undefined
        }
      />
  );
}


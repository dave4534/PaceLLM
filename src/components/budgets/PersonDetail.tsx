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
import {Icon} from '@astryxdesign/core/Icon';
import {Table, pixel, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {useToast} from '@astryxdesign/core/Toast';
import {useRouter} from 'next/navigation';
import {alertSentTo, firstName, people, personName, type BudgetRow} from '@/lib/data';
import {viewPerson} from '@/lib/engine';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {personConsumption} from '@/lib/forecast';
import {PanelConsumption} from './PanelParts';
import {variantForPercent} from '@/components/overview/parts';
import {percent, tokens, usd} from '@/lib/format';
import {ChevronIcon, InfoIcon, SlackIcon, WarningIcon} from '../icons';
import {Consumed} from './parts';
import {EntityAvatar} from '@/components/EntityAvatar';

// The fixed order from Policy logic.md: the first level that has a limit wins.
const ORDER = ['Override: highest', 'Hard cap: lowest', 'Group: highest', 'Org default'];

function levelOf(b: BudgetRow): number {
  if (b.source === 'override') return 1;
  if (b.hardCap) return 2;
  if (b.source === 'group') return 3;
  return 4;
}

function tagOf(b: BudgetRow): string {
  if (b.source === 'override') return 'Override';
  if (b.source === 'default') return 'Default';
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
  const router = useRouter();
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
  const banner =
    s.status === 'Blocked'
      ? {variant: 'red' as const, icon: WarningIcon, text: `Blocked by ${s.blocking.map(b => b.name).join(' and ') || eff.name}. Access resumes Dec 1.`}
      : s.status === 'Exceeded'
        ? {variant: 'red' as const, icon: WarningIcon, text: `Over the limit at ${s.consumedPercent}%. Monitor only, so access continues.`}
        : s.status === 'Near limit' && alertSent
          ? {variant: 'orange' as const, icon: WarningIcon, text: `Near the limit at ${s.consumedPercent}%. ${who} got the ${alertSent.at_percent}% alert.`}
          : null;

  const own: OwnRow[] = [
    {id: eff.id, level: levelOf(eff), budget: eff, applies: true, consumed},
    ...s.replaced.map(b => ({id: b.id, level: levelOf(b), budget: b, applies: false, consumed})),
  ].sort((a, z) => a.level - z.level || z.budget.limitUsd - a.budget.limitUsd);

  const shared: SharedRow[] = s.shared.map(b => ({id: b.id, budget: b, first: s.blocksFirst?.id === b.id}));

  const ownColumns: TableColumn<OwnRow>[] = [
    {key: 'level', header: 'Priority', width: pixel(84)},
    {
      key: 'name',
      header: 'Name',
      width: proportional(2.2, {minWidth: 130}),
      renderCell: r => (
        <VStack gap={0.5}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight={r.applies ? 'semibold' : 'normal'} color={r.applies ? 'primary' : 'secondary'}>
              {r.budget.name}
            </Text>
            <Token size="sm" label={tagOf(r.budget)} />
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
        <Consumed
          name={r.budget.name}
          percent={percent(r.consumed, r.budget.limitUsd)}
          variant={variantForPercent(percent(r.consumed, r.budget.limitUsd))}
          caption={`${usd(r.consumed)} / ${usd(r.budget.limitUsd)} · ${r.budget.action} at limit`}
        />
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

  const sharedColumns: TableColumn<SharedRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(2.8, {minWidth: 210}),
      renderCell: r => (
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text weight="semibold">{r.budget.name}</Text>
          <Token size="sm" label="Shared" />
          {r.first && <Token size="sm" color="red" label="Blocks first" />}
        </HStack>
      ),
    },
    {
      key: 'consumed',
      header: 'Consumed',
      width: proportional(2, {minWidth: 130}),
      renderCell: r => (
        <Consumed
          name={r.budget.name}
          percent={r.budget.consumedPercent}
          variant={variantForPercent(r.budget.consumedPercent)}
          caption={`${usd(r.budget.consumedUsd)} / ${usd(r.budget.limitUsd)} · ${r.budget.action} at limit`}
        />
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
                  <Text type="label" color="secondary">
                    Effective budget
                  </Text>
                  {/* Same inline banner as Overall consumption on Overview, in the status colour. */}
                  {banner && (
                    <Card variant={banner.variant} padding={3}>
                      <HStack gap={2} vAlign="center">
                        <Icon icon={banner.icon} />
                        <Text weight="medium">{banner.text}</Text>
                      </HStack>
                    </Card>
                  )}
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="display-3" hasTabularNumbers>
                      {usd(eff.limitUsd)}
                    </Text>
                    <Text color="secondary">
                      per month (≈ {tokens(eff.limitUsd)} tokens) · {action}
                    </Text>
                  </HStack>
                  <Consumed
                    name={`${name}'s effective budget`}
                    percent={s.consumedPercent}
                    status={s.status}
                    caption={`${usd(consumed)} of ${usd(eff.limitUsd)} consumed · ${usd(left)} left · Resets Dec 1`}
                  />
                </VStack>
              </Card>

              <VStack gap={3}>
                <VStack gap={1}>
                  <HStack gap={1} vAlign="center">
                    <Heading level={2}>Own limit</Heading>
                    <Button
                      variant="ghost"
                      size="sm"
                      isIconOnly
                      icon={<Icon icon={InfoIcon} />}
                      label="About own limit"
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
                        label={`${i + 1} ${label}`}
                        description={levelOf(eff) === i + 1 ? 'This level applies' : undefined}
                      />
                      {i < ORDER.length - 1 && <Icon icon={ChevronIcon} size="xsm" color="tertiary" />}
                    </HStack>
                  ))}
                </HStack>
                <Table data={own} columns={ownColumns} idKey="id" />
              </VStack>

              {shared.length > 0 && (
                <VStack gap={3}>
                  <VStack gap={1}>
                    <HStack gap={1} vAlign="center">
                      <Heading level={2}>Shared budgets</Heading>
                      <Button
                        variant="ghost"
                        size="sm"
                        isIconOnly
                        icon={<Icon icon={InfoIcon} />}
                        label="About shared budgets"
                        tooltip={`${who}'s usage counts toward every shared budget of their groups, on top of their own limit.`}
                      />
                    </HStack>
                    <Text color="secondary">All apply at once</Text>
                  </VStack>
                  <Table data={shared} columns={sharedColumns} idKey="id" />
                </VStack>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={4}>
            <HStack hAlign="end" gap={2} wrap="wrap">
              <Button label="Copy link" onClick={() => toast({body: 'Link copied.'})} />
              <Button label={`See what ${who} sees`} href={`/blocked/${personId}`} />
              <Button
                variant="primary"
                label={eff.source === 'override' ? 'Edit override' : 'Add override'}
                onClick={() =>
                  router.push(eff.source === 'override' ? `/budgets/${eff.id}/edit` : `/budgets/new?person=${personId}`)
                }
              />
            </HStack>
          </LayoutFooter>
        }
      />
  );
}


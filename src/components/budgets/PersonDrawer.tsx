'use client';

import {Drawer, DrawerHeader} from '@astryxdesign/core/Drawer';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Button} from '@astryxdesign/core/Button';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {useToast} from '@astryxdesign/core/Toast';
import {
  budgetById,
  firstName,
  groupNamesOf,
  personName,
  personSummaries,
  type BudgetRow,
  type PersonSummary,
} from '@/lib/data';
import {percent, tokens, usd} from '@/lib/format';
import {ChevronIcon} from '../icons';
import {Consumed} from './parts';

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

// Language guidelines, decision 22: the winning limit first, then one plain reason.
function explain(id: string, s: PersonSummary, eff: BudgetRow): string {
  const who = firstName(id);
  const amount = `${usd(eff.limitUsd)} (≈ ${tokens(eff.limitUsd)} tokens)`;
  const losing = (s.replaced ?? []).map(r => usd(r.limit_usd)).join(', ');
  const groupName = eff.appliesTo;
  let first: string;
  switch (s.why) {
    case 'override':
      first = `${who}'s personal limit of ${amount} applies. It was set just for ${who}, so it takes priority over all group limits${losing ? ` (${losing})` : ''}.`;
      break;
    case 'hard_cap':
      first = `${groupName}'s hard cap of ${amount} applies. A hard cap takes priority over every other group limit${losing ? ` (${losing})` : ''}.`;
      break;
    case 'highest_group':
      first = `${groupName}'s limit of ${amount} applies. It's the highest of ${who}'s group limits${losing ? ` (${losing})` : ''}.`;
      break;
    default:
      first = `The org default of ${amount} applies. None of ${who}'s groups has its own limit.`;
  }
  const shared = (s.shared_budgets ?? []).map(b => budgetById.get(b)).filter(Boolean) as BudgetRow[];
  const also = shared.length
    ? ` ${who} also shares ${shared.map(b => `${usd(b.limitUsd)} with ${b.appliesTo}`).join(' and ')}.`
    : '';
  return first + also;
}

type OwnRow = {id: string; level: number; budget: BudgetRow; applies: boolean; consumed: number};
type SharedRow = {id: string; budget: BudgetRow; first: boolean};

export function PersonDrawer({
  personId,
  isOpen,
  onClose,
}: {
  personId: string | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  if (!personId) return null;
  const s = personSummaries.get(personId);
  const eff = s?.effective_budget ? budgetById.get(s.effective_budget) : undefined;
  const name = personName(personId);
  const who = firstName(personId);
  const groupNames = groupNamesOf(personId);
  const soon = () => toast({body: 'This step comes with the edit budget screens.'});

  const header = (
    <DrawerHeader
      title={name}
      subtitle={`Person · Groups: ${groupNames.join(', ') || 'none'}`}
      startContent={<Avatar name={name} size="md" tooltip={false} />}
      onOpenChange={() => onClose()}
      hasDivider
    />
  );

  if (!s || !eff) {
    return (
      <Drawer isOpen={isOpen} onOpenChange={open => !open && onClose()} label={`${name} details`} width={640}>
        <Layout
          header={header}
          content={
            <LayoutContent>
              <Text>{name} has left the company. No budget applies. Past usage stays in reports.</Text>
            </LayoutContent>
          }
        />
      </Drawer>
    );
  }

  const consumed = s.consumed_usd;
  const left = Math.max(eff.limitUsd - consumed, 0);
  const action = s.effective_action === 'block' ? 'Block' : 'Monitor';

  const own: OwnRow[] = [
    {id: eff.id, level: levelOf(eff), budget: eff, applies: true, consumed},
    ...(s.replaced ?? [])
      .map(r => budgetById.get(r.budget))
      .filter((b): b is BudgetRow => Boolean(b))
      .map(b => ({id: b.id, level: levelOf(b), budget: b, applies: false, consumed})),
  ].sort((a, z) => a.level - z.level || z.budget.limitUsd - a.budget.limitUsd);

  const shared: SharedRow[] = (s.shared_budgets ?? [])
    .map(id => budgetById.get(id))
    .filter((b): b is BudgetRow => Boolean(b))
    .map(b => ({id: b.id, budget: b, first: s.blocks_first === b.id}));

  const ownColumns: TableColumn<OwnRow>[] = [
    {key: 'level', header: 'Priority', width: proportional(0.8, {minWidth: 74})},
    {
      key: 'name',
      header: 'Name',
      width: proportional(3, {minWidth: 180}),
      renderCell: r => (
        <VStack gap={0.5}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight={r.applies ? 'semibold' : 'normal'} color={r.applies ? 'primary' : 'secondary'}>
              {r.budget.name}
            </Text>
            <Token size="sm" label={tagOf(r.budget)} />
            {r.applies && s.blocks_first === r.budget.id && <Token size="sm" color="red" label="Blocks first" />}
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
      width: proportional(2, {minWidth: 140}),
      renderCell: r => (
        <Consumed
          name={r.budget.name}
          percent={percent(r.consumed, r.budget.limitUsd)}
          status={r.applies ? s.status : 'Within budget'}
          caption={`${usd(r.consumed)} / ${usd(r.budget.limitUsd)}`}
        />
      ),
    },
    {
      key: 'applies',
      header: 'Status',
      width: proportional(1.2, {minWidth: 104}),
      renderCell: r => <Token size="sm" color={r.applies ? 'blue' : 'default'} label={r.applies ? 'Applies' : 'Replaced'} />,
    },
    {
      key: 'action',
      header: 'At limit',
      width: proportional(1, {minWidth: 80}),
      renderCell: r => <Text color={r.applies ? 'primary' : 'secondary'}>{r.budget.action}</Text>,
    },
  ];

  const sharedColumns: TableColumn<SharedRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(3.7, {minWidth: 200}),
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
      width: proportional(2, {minWidth: 140}),
      renderCell: r => (
        <Consumed
          name={r.budget.name}
          percent={r.budget.consumedPercent}
          status={r.budget.status}
          caption={`${usd(r.budget.consumedUsd)} / ${usd(r.budget.limitUsd)}`}
        />
      ),
    },
    {
      key: 'applies',
      header: 'Status',
      width: proportional(1.2, {minWidth: 104}),
      renderCell: () => <Token size="sm" color="blue" label="Applies" />,
    },
    {key: 'action', header: 'At limit', width: proportional(1, {minWidth: 80}), renderCell: r => <Text>{r.budget.action}</Text>},
  ];

  return (
    <Drawer isOpen={isOpen} onOpenChange={open => !open && onClose()} label={`${name} details`} width={680}>
      <Layout
        header={header}
        content={
          <LayoutContent>
            <VStack gap={6}>
              <Card>
                <VStack gap={3}>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Text type="label" color="secondary">
                      Effective budget
                    </Text>
                    <Token size="sm" label={s.status} color={s.status === 'Blocked' ? 'red' : 'default'} />
                  </HStack>
                  <HStack gap={2} vAlign="end" wrap="wrap">
                    <Text type="display-3" hasTabularNumbers>
                      {usd(eff.limitUsd)}
                    </Text>
                    <Text color="secondary">
                      per month (≈ {tokens(eff.limitUsd)} tokens) · {action}
                    </Text>
                  </HStack>
                  <Consumed
                    name={`${name}'s effective budget`}
                    percent={s.consumed_percent ?? percent(consumed, eff.limitUsd)}
                    status={s.status}
                    caption={`${usd(consumed)} of ${usd(eff.limitUsd)} consumed · ${usd(left)} left · Resets Dec 1`}
                  />
                  <Text>{explain(personId, s, eff)}</Text>
                  {(s.blocking_budgets ?? []).length > 0 && (
                    <Text weight="semibold">
                      Blocked by {(s.blocking_budgets ?? []).map(b => budgetById.get(b)?.name ?? b).join(' and ')}. Access
                      resumes Dec 1.
                    </Text>
                  )}
                </VStack>
              </Card>

              <VStack gap={3}>
                <VStack gap={1}>
                  <Heading level={3}>Own limit: only one applies</Heading>
                  <Text color="secondary">The first level with a limit wins and replaces the rest.</Text>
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
                    <Heading level={3}>Shared budgets: all apply at once</Heading>
                    <Text color="secondary">
                      {who}&apos;s usage counts toward every shared budget of their groups, on top of their own limit.
                    </Text>
                  </VStack>
                  <Table data={shared} columns={sharedColumns} idKey="id" />
                </VStack>
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end" gap={2} wrap="wrap">
              <Button label="Copy link" onClick={() => toast({body: 'Link copied.'})} />
              <Button
                variant="primary"
                label={eff.source === 'override' ? 'Edit override' : 'Add override'}
                onClick={soon}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Drawer>
  );
}

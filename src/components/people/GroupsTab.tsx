'use client';

import {useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {StackItem} from '@astryxdesign/core/Layout';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {groupConsumed, liveGroups, membersOf, personName, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {Consumed, usageCaption} from '@/components/budgets/parts';
import {EntityAvatar} from '@/components/EntityAvatar';
import {SortSelector} from '@/components/SortSelector';
import {StatusChip, statusRank} from '@/components/StatusChip';
import {sortGroups} from '@/lib/sorts';
import {MoreIcon, ViewIcon} from '@/components/icons';

// One row per group, seen from the group's side: which budgets apply to it and how its pool is doing
// (Eyal K, 2026-12-06: "a screen that shows me all my groups, and the budgets that apply to each").
type GroupRow = {
  id: string;
  name: string;
  owner: string;
  members: number;
  perUser: BudgetRow | null;
  pool: BudgetRow | null;
  own: BudgetRow[];
  // The worst status among the group's own budgets (per-user and pool); null when the group has none.
  status: BudgetStatus | null;
  // For "Most over budget": worst status, then the fullest budget (lib/sorts.ts).
  overScore: number;
  thisMonth: number;
  lastMonth: number;
};

const statuses: BudgetStatus[] = ['Blocked', 'Exceeded', 'Near limit', 'Within budget'];

// A group matches a Status or Action filter when any of its own budgets (per-user or pool) does.
const hasStatus = (r: GroupRow, st: string) => r.own.some(b => b.status === st);
const hasAction = (r: GroupRow, a: string) => r.own.some(b => b.action === a);

export function GroupsTab() {
  const ui = useUi();
  const {budgets} = useBudgets();
  const rows = useMemo<GroupRow[]>(
    () =>
      liveGroups.map(g => {
        const own = budgets.filter(b => b.groupIds.includes(g.id));
        // Everyone's per-user budget is the org default.
        const perUser = own.filter(b => b.type === 'Per user').sort((a, z) => z.limitUsd - a.limitUsd)[0] ?? null;
        const status = own.length ? own.map(b => b.status).sort((a, z) => statusRank[z] - statusRank[a])[0] : null;
        return {
          id: g.id,
          name: g.name,
          owner: personName(g.owner),
          // Everyone still in the group, people who left included (they stay until someone cleans up), as on Budgets.
          members: membersOf(g.id).length,
          perUser,
          pool: own.find(b => b.type === 'Shared pool') ?? null,
          own,
          status,
          overScore: status ? statusRank[status] * 10000 + Math.max(...own.map(b => b.consumedPercent)) : -1,
          thisMonth: groupConsumed(g.id, '2026-11'),
          lastMonth: groupConsumed(g.id, '2026-10'),
        };
      }),
    [budgets],
  );
  const open = (b: BudgetRow) => ui.openBudget(b.id);

  const columns: TableColumn<GroupRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(1.4, {minWidth: 170}),
      renderCell: r => {
        const first = r.pool ?? r.perUser;
        return (
          <HStack gap={3} vAlign="center">
            <EntityAvatar id={r.id} kind={r.id === 'g_everyone' ? 'org' : 'group'} name={r.name} />
            <VStack gap={0} hAlign="start">
              {first ? (
                <Link
                  isStandalone
                  color="primary"
                  weight="medium"
                  tooltip={`View ${first.name}`}
                  onClick={() => open(first)}
                >
                  {r.name}
                </Link>
              ) : (
                <Text weight="medium">{r.name}</Text>
              )}
              <Text type="supporting" color="secondary" hasTabularNumbers>
                {r.members.toLocaleString('en-US')} {r.members === 1 ? 'member' : 'members'}
              </Text>
            </VStack>
          </HStack>
        );
      },
    },
    {
      key: 'status',
      header: 'Status',
      width: proportional(0.9, {minWidth: 150}),
      renderCell: r => (r.status ? <StatusChip status={r.status} /> : <Text color="secondary">No group budget</Text>),
    },
    {
      key: 'perUser',
      header: 'Per-user limit',
      width: proportional(1, {minWidth: 100}),
      renderCell: r =>
        r.perUser ? (
          <VStack gap={0}>
            <Text hasTabularNumbers>{usd(r.perUser.limitUsd)} each</Text>
            <Text type="supporting" color="secondary">
              {r.perUser.hardCap ? 'Hard cap' : r.perUser.action}
            </Text>
          </VStack>
        ) : (
          <Text color="secondary">Org default applies</Text>
        ),
    },
    {
      key: 'pool',
      header: 'Shared pool',
      width: proportional(1.6, {minWidth: 150}),
      renderCell: r =>
        r.pool ? (
          <VStack gap={0}>
            <Consumed
              name={r.pool.name}
              percent={r.pool.consumedPercent}
              caption={usageCaption(r.pool.status, r.pool.consumedPercent)}
            />
            <Text type="supporting" color="secondary" hasTabularNumbers>
              {usd(r.pool.limitUsd)} shared pool · {r.pool.action}
            </Text>
          </VStack>
        ) : (
          <Text color="secondary">No shared pool</Text>
        ),
    },
    {
      key: 'id',
      header: '',
      width: proportional(0.3, {minWidth: 40}),
      renderCell: r => (
        <HStack hAlign="end">
          <MoreMenu
            label={`More actions for ${r.name}`}
            icon={<Icon icon={MoreIcon} />}
            alignment="end"
            items={
              r.own.length
                ? r.own.map(b => ({label: `View ${b.name}`, icon: <Icon icon={ViewIcon} />, onClick: () => open(b)}))
                : [{label: 'No budgets yet', icon: <Icon icon={ViewIcon} />, isDisabled: true, onClick: () => {}}]
            }
          />
        </HStack>
      ),
    },
  ];

  // Search and filters sit on each tab, in the same place as on Users (Dave, 2026-12-06).
  const [query, setQuery] = useState('');
  const [pool, setPool] = useState('All');
  const [status, setStatus] = useState('All');
  const [action, setAction] = useState('All');
  const q = query.trim().toLowerCase();
  const sorted = useMemo(
    () =>
      sortGroups(
        rows.filter(
          r =>
            (!q || r.name.toLowerCase().includes(q)) &&
            (pool === 'All' || (pool === 'Yes') === !!r.pool) &&
            (status === 'All' || hasStatus(r, status)) &&
            (action === 'All' || hasAction(r, action)),
        ),
        ui.sorts.groups,
      ),
    [rows, q, pool, status, action, ui.sorts.groups],
  );
  return (
    <VStack gap={4}>
      <HStack gap={2} vAlign="start">
        <StackItem size="fill">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <TextInput
              type="search"
              label="Search groups"
              isLabelHidden
              placeholder="Search groups"
              value={query}
              onChange={setQuery}
            />
            <Selector
              label="Shared pool"
              renderValue={o => `Shared pool: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={['All', 'Yes', 'No'].map(v => ({
                value: v,
                label: v === 'All' ? v : `${v} (${rows.filter(r => (v === 'Yes') === !!r.pool).length})`,
              }))}
              value={pool}
              onChange={v => setPool(v ?? 'All')}
            />
            <Selector
              label="Status"
              renderValue={o => `Status: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={[
                {value: 'All', label: 'All'},
                ...statuses.map(st => ({value: st, label: `${st} (${rows.filter(r => hasStatus(r, st)).length})`})),
              ]}
              value={status}
              onChange={v => setStatus(v ?? 'All')}
            />
            <Selector
              label="Action"
              renderValue={o => `Action: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={['All', 'Monitor', 'Block'].map(v => ({value: v, label: v}))}
              value={action}
              onChange={v => setAction(v ?? 'All')}
            />
          </HStack>
        </StackItem>
        <SortSelector list="groups" />
      </HStack>
      <Table
        data={sorted}
        columns={columns}
        idKey="id"
        hasHover
        emptyState={<EmptyState isCompact title="No groups match" description="Clear the search or the filters." />}
      />
    </VStack>
  );
}

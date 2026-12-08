'use client';

import {askItems, useAskAbout} from '@/assistant/ask';
import {useMemo, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, proportional, useTablePagination, type TableColumn} from '@astryxdesign/core/Table';
import {StackItem} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {
  groupNamesOf,
  groupIdsOf,
  liveGroups,
  people,
  personSummaries,
  type BudgetRow,
  type BudgetStatus,
} from '@/lib/data';
import {viewPerson, type PersonView} from '@/lib/engine';
import {usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {UsageCell} from '@/components/UsageCell';
import {StatusChip} from '@/components/StatusChip';
import {EntityAvatar} from '@/components/EntityAvatar';
import {SortSelector} from '@/components/SortSelector';
import {sortUsers} from '@/lib/sorts';
import {MoreIcon, ViewIcon} from '@/components/icons';

// One row per person who still works here: the bottom line of every budget on them (Eyal K, 2026-12-06:
// "a table of users, with how much budget each one really has"). The numbers come from viewPerson, the same
// function the person's side panel uses, so the row and the panel always agree.
export type UserRow = {
  id: string;
  name: string;
  department: string;
  groups: string[];
  groupIds: string[];
  status: BudgetStatus;
  percent: number;
  limitUsd: number;
  limitFrom: string;
  /** The Budget column (Dave, 2026-12-08): the per-user limit, unless a shared pool blocks the person, then that pool.
   *  For example Maya: $4,000 · Platform squad · Shared pool · 103% consumed, instead of her own $200 at 86%. */
  shown: {usd: number; from: string; percent: number; isPool: boolean};
  thisMonth: number;
  lastMonth: number;
};

const statuses: BudgetStatus[] = ['Blocked', 'Exceeded', 'Near limit', 'Within budget'];
const PAGE = 25;

export function useUserRows(): UserRow[] {
  const {budgets} = useBudgets();
  return useMemo(() => userRows(budgets), [budgets]);
}

// Plain function, so scripts/check-consistency.ts checks the same rows the table shows.
export function userRows(budgets: BudgetRow[]): UserRow[] {
  return [...people.values()]
    .filter(p => p.status !== 'deactivated')
    .flatMap(p => {
      const v = viewPerson(p.id, budgets);
      if (!v.budget) return [];
      const b = v.budget;
      const limitFrom =
        v.why === 'override'
          ? 'Override'
          : v.why === 'hard_cap'
            ? `Hard cap · ${b.appliesTo}`
            : v.why === 'org_default'
              ? 'Org default'
              : b.appliesTo;
      return [
        {
          id: p.id,
          name: p.name,
          department: p.department,
          groups: groupNamesOf(p.id).filter(g => g !== 'Everyone'),
          groupIds: groupIdsOf(p.id),
          status: v.status,
          percent: v.consumedPercent,
          limitUsd: b.limitUsd,
          limitFrom,
          shown: shownBudget(v, b.limitUsd, limitFrom),
          thisMonth: v.consumedUsd,
          lastMonth: personSummaries.get(p.id)?.consumed_last_month_usd ?? 0,
        },
      ];
    });
}

// Which budget the row shows. Blocked by the per-user limit itself (alone or with a pool): the per-user limit, it is
// spent anyway. Blocked only by shared pools: the fullest one, the same budget the panel's banner names first.
export function shownBudget(v: PersonView, limitUsd: number, limitFrom: string): UserRow['shown'] {
  const own = {usd: limitUsd, from: limitFrom, percent: v.consumedPercent, isPool: false};
  if (!v.budget || v.blocking.some(x => x.id === v.budget!.id)) return own;
  const pool = [...v.blocking].sort((a, z) => z.consumedPercent - a.consumedPercent)[0];
  return pool ? {usd: pool.limitUsd, from: pool.name, percent: pool.consumedPercent, isPool: true} : own;
}

export function UsersTab({all}: {all: UserRow[]}) {
  const ui = useUi();
  const ask = useAskAbout();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [group, setGroup] = useState('All');
  const [page, setPage] = useState(1);
  const q = query.trim().toLowerCase();

  const rows = useMemo(
    () =>
      all.filter(
        r =>
          (status === 'All' || r.status === status) &&
          (group === 'All' || r.groupIds.includes(group)) &&
          (!q || `${r.name} ${r.department} ${r.groups.join(' ')}`.toLowerCase().includes(q)),
      ),
    [all, status, group, q],
  );
  // Most over budget first (Dave, 2026-12-06), or the order picked in the Sort selector.
  const sortedData = useMemo(() => sortUsers(rows, ui.sorts.users), [rows, ui.sorts.users]);
  const pages = Math.max(1, Math.ceil(sortedData.length / PAGE));
  const current = Math.min(page, pages);
  const pagination = useTablePagination<UserRow>({
    page: current,
    onPageChange: setPage,
    totalItems: sortedData.length,
    pageSize: PAGE,
  });
  const shown = sortedData.slice((current - 1) * PAGE, current * PAGE);
  const filter = (f: () => void) => {
    f();
    setPage(1);
  };

  const columns: TableColumn<UserRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(1.4, {minWidth: 170}),
      renderCell: r => (
        <HStack gap={3} vAlign="center">
          <EntityAvatar id={r.id} name={r.name} />
          <VStack gap={0} hAlign="start">
            {/* A link, not a ghost button, so the name lines up with the department under it. */}
            <Link
              isStandalone
              color="primary"
              weight="medium"
              tooltip={`View ${r.name}'s budgets`}
              onClick={() => ui.openPerson(r.id)}
            >
              {r.name}
            </Link>
            <Text type="supporting" color="secondary">
              {r.department}
            </Text>
          </VStack>
        </HStack>
      ),
    },
    {
      key: 'groups',
      header: 'Groups',
      width: proportional(1.1, {minWidth: 110}),
      renderCell: r => <Text maxLines={2}>{r.groups.join(', ') || 'Everyone only'}</Text>,
    },
    {
      key: 'limitUsd',
      header: 'Budget',
      width: proportional(0.9, {minWidth: 100}),
      renderCell: r => (
        <VStack gap={0}>
          <Text hasTabularNumbers>{usd(r.shown.usd)}</Text>
          <Text type="supporting" color="secondary" maxLines={2}>
            {r.shown.from}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'percent',
      header: 'Consumed',
      width: proportional(1.5, {minWidth: 170}),
      // The status has its own column now, so the caption under the bar is the number alone.
      renderCell: r => <UsageCell name={r.shown.isPool ? `${r.name}, ${r.shown.from}` : r.name} percent={r.shown.percent} />,
    },
    {
      key: 'status',
      header: 'Status',
      width: proportional(0.9, {minWidth: 150}),
      renderCell: r => <StatusChip status={r.status} />,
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
            items={[...askItems(ask, `Tell me about ${r.name}'s budget.`), {label: 'View budgets', icon: <Icon icon={ViewIcon} />, onClick: () => ui.openPerson(r.id)}]}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={4}>
      <HStack gap={2} vAlign="start">
        <StackItem size="fill">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <TextInput
              type="search"
              label="Search people"
              isLabelHidden
              placeholder="Search people"
              value={query}
              onChange={v => filter(() => setQuery(v))}
            />
            <Selector
              label="Status"
              renderValue={o => `Status: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={[
                {value: 'All', label: 'All'},
                ...statuses.map(st => ({
                  value: st,
                  label: `${st} (${all.filter(r => r.status === st).length.toLocaleString('en-US')})`,
                })),
              ]}
              value={status}
              onChange={v => filter(() => setStatus(v ?? 'All'))}
            />
            <Selector
              label="Group"
              renderValue={o => `Group: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={[
                {value: 'All', label: 'All'},
                ...liveGroups.filter(g => g.id !== 'g_everyone').map(g => ({value: g.id, label: g.name})),
              ]}
              value={group}
              onChange={v => filter(() => setGroup(v ?? 'All'))}
            />
          </HStack>
        </StackItem>
        <SortSelector list="users" />
      </HStack>
      <Table
        data={shown}
        columns={columns}
        idKey="id"
        hasHover
        plugins={{pagination}}
        emptyState={<EmptyState isCompact title="No people match" description="Clear the search or the filters." />}
      />
    </VStack>
  );
}

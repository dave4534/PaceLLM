'use client';

import {useMemo} from 'react';
import {useRouter} from 'next/navigation';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {StackItem} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Card} from '@astryxdesign/core/Card';
import {List} from '@astryxdesign/core/List';
import {Item} from '@astryxdesign/core/Item';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {Token} from '@astryxdesign/core/Token';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Selector} from '@astryxdesign/core/Selector';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {
  countByStatus,
  groupNamesOf,
  groups,
  membersOf,
  people,
  personName,
  type BudgetRow,
  type BudgetStatus,
} from '@/lib/data';
import {usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {resolve} from '@/lib/engine';
import {useUi} from '@/lib/ui';
import {BudgetsIcon, MoreIcon, ViewIcon, EditIcon, DeleteIcon} from '../icons';
import {Consumed, KindMark, usageCaption} from './parts';
import {EntityAvatar} from '@/components/EntityAvatar';
import {SortSelector} from '@/components/SortSelector';
import {sortBudgets} from '@/lib/sorts';

const statusFilters: BudgetStatus[] = ['Blocked', 'Exceeded', 'Near limit'];
const kinds = ['All', 'Org-wide', 'Group', 'Person', 'Agent'];
const types = ['All', 'Per user', 'Shared'];
const actions = ['All', 'Monitor', 'Block'];

export function ActiveTab({
  onOpenBudget,
  onOpenPerson,
  onDelete,
}: {
  onOpenBudget: (b: BudgetRow) => void;
  onOpenPerson: (personId: string) => void;
  onDelete: (b: BudgetRow) => void;
}) {
  const router = useRouter();
  const {budgets} = useBudgets();
  const {filters, setFilters, sorts} = useUi();
  const {query, status, kind, type, action} = filters;
  const setQuery = (v: string) => setFilters({query: v});
  const setStatus = (v: BudgetStatus | null) => setFilters({status: v});
  const setKind = (v: string) => setFilters({kind: v});
  const setType = (v: string) => setFilters({type: v});
  const setAction = (v: string) => setFilters({action: v});
  const q = query.trim().toLowerCase();

  const open = (b: BudgetRow) =>
    b.kind === 'Person' && b.personIds[0] ? onOpenPerson(b.personIds[0]) : onOpenBudget(b);

  const rows = useMemo(
    () =>
      sortBudgets(
        budgets.filter(
          b =>
            (!status || b.status === status) &&
            (kind === 'All' || b.kind === kind) &&
            (type === 'All' || b.type === type) &&
            (action === 'All' || b.action === action),
        ),
        sorts.budgets,
      ),
    [budgets, status, kind, type, action, sorts.budgets],
  );

  // Search answers three questions at once: which person, which group, which budget.
  const found = useMemo(() => {
    if (!q) return null;
    return {
      people: [...people.values()].filter(p => p.name.toLowerCase().includes(q)).slice(0, 5),
      groups: [...groups.values()].filter(g => g.name.toLowerCase().includes(q)).slice(0, 4),
      budgets: budgets.filter(b => b.name.toLowerCase().includes(q)).slice(0, 5),
    };
  }, [q, budgets]);

  const columns: TableColumn<BudgetRow>[] = [
    {
      key: 'name',
      header: 'Name',
      width: proportional(2, {minWidth: 180}),
      renderCell: b => (
        <HStack gap={3} vAlign="center">
          <KindMark budget={b} />
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Button variant="ghost" size="sm" label={b.name} tooltip="View budget" onClick={() => open(b)} />
            {b.source === 'default' && <Token size="sm" label="Default" />}
            {b.hardCap && <Token size="sm" label="Hard cap" />}
          </HStack>
        </HStack>
      ),
    },
    {
      key: 'appliesTo',
      header: 'Applies to',
      width: proportional(1.05, {minWidth: 100}),
      renderCell: b => (
        <VStack gap={0}>
          <Text maxLines={1}>{b.appliesTo}</Text>
          <Text type="supporting" color="secondary">
            {b.people === 1 ? '1 person' : `${b.people.toLocaleString('en-US')} people`}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'consumedPercent',
      header: 'Consumed',
      width: proportional(2, {minWidth: 220}), // fits a 30-character caption on one line; weight 2 so its floor doesn't make the table wider than before
      renderCell: b => (
        <Consumed
          name={b.name}
          percent={b.consumedPercent}
          caption={usageCaption(b.status, b.consumedPercent, b.type === 'Per user' && b.people > 1)}
        />
      ),
    },
    {
      key: 'limitUsd',
      header: 'Limit',
      width: proportional(0.8, {minWidth: 76}),
      renderCell: b => (
        <Text hasTabularNumbers textWrap="nowrap">
          {usd(b.limitUsd)}
          {b.type === 'Per user' && b.people > 1 ? ' each' : ''}
        </Text>
      ),
    },
    {
      key: 'id',
      header: '',
      width: proportional(0.4, {minWidth: 40}),
      renderCell: b => (
        <HStack hAlign="end">
          <MoreMenu
            label={`More actions for ${b.name}`}
            icon={<Icon icon={MoreIcon} />}
            alignment="end"
            // Opening the menu fetches the edit form ahead, so Edit budget shows its skeleton at once.
            onOpenChange={o => o && router.prefetch(`/budgets/${b.id}/edit`)}
            items={[
              {
                label: 'View budget',
                icon: <Icon icon={ViewIcon} />,
                onClick: () => open(b),
              },
              {
                label: 'Edit budget',
                icon: <Icon icon={EditIcon} />,
                onClick: () => router.push(`/budgets/${b.id}/edit`),
              },
              ...(b.source === 'default'
                ? []
                : [
                    {type: 'divider' as const},
                    {
                      label: 'Delete budget',
                      icon: <Icon icon={DeleteIcon} />,
                      variant: 'destructive' as const,
                      onClick: () => onDelete(b),
                    },
                  ]),
            ]}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={4}>
      {/* Filters on the left (they wrap if the pane is narrow); the sort stays top right (Dave, 2026-12-06). */}
      <HStack gap={2} vAlign="start">
        <StackItem size="fill">
          <HStack gap={2} vAlign="center" wrap="wrap">
            <TextInput
              type="search"
              label="Search budgets or people"
              isLabelHidden
              placeholder="Search budgets or people"
              value={query}
              onChange={setQuery}
            />
            {/* Status (Dave, 2026-12-01): replaces the Blocked, Exceeded and Near limit chips, left of Kind. */}
            <Selector
              label="Status"
              renderValue={o => `Status: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={[
                {value: 'All', label: 'All'},
                ...statusFilters.map(f => ({
                  value: f,
                  label: `${f} (${countByStatus(budgets, f)})`,
                })),
              ]}
              value={status ?? 'All'}
              onChange={v => setStatus(!v || v === 'All' ? null : (v as BudgetStatus))}
            />
            <Selector
              label="Kind"
              renderValue={o => `Kind: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={kinds.map(k => ({value: k, label: k}))}
              value={kind}
              onChange={v => setKind(v ?? 'All')}
            />
            <Selector
              label="Type"
              renderValue={o => `Type: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={types.map(k => ({value: k, label: k}))}
              value={type}
              onChange={v => setType(v ?? 'All')}
            />
            <Selector
              label="Action"
              renderValue={o => `Action: ${o.label}`}
              isLabelHidden
              variant="secondary"
              options={actions.map(k => ({value: k, label: k}))}
              value={action}
              onChange={v => setAction(v ?? 'All')}
            />
          </HStack>
        </StackItem>
        <SortSelector list="budgets" />
      </HStack>

      {found ? (
        <Card padding={2}>
          {found.people.length + found.groups.length + found.budgets.length === 0 ? (
            <EmptyState
              isCompact
              title={`Nothing matches "${query}"`}
              description="Try a person, a group or a budget name."
            />
          ) : (
            <VStack gap={2}>
              {found.people.length > 0 && (
                <List
                  header={
                    <Text type="label" color="secondary">
                      People ({found.people.length})
                    </Text>
                  }
                >
                  {found.people.map(p => {
                    const eff = resolve(p.id, budgets).budget;
                    return (
                      <Item
                        key={p.id}
                        as="li"
                        label={p.name}
                        description={`${
                          groupNamesOf(p.id)
                            .filter(g => g !== 'Everyone')
                            .join(', ') || 'No groups'
                        } · ${
                          eff
                            ? `${usd(eff.limitUsd)} limit from ${eff.source === 'override' ? 'an override' : eff.appliesTo}`
                            : 'No budget'
                        }`}
                        startContent={<EntityAvatar id={p.id} name={p.name} />}
                        onClick={() => onOpenPerson(p.id)}
                      />
                    );
                  })}
                </List>
              )}
              {found.groups.length > 0 && (
                <List
                  header={
                    <Text type="label" color="secondary">
                      Groups ({found.groups.length})
                    </Text>
                  }
                >
                  {found.groups.map(g => {
                    const own = budgets.filter(b => b.groupIds.includes(g.id));
                    return (
                      <Item
                        key={g.id}
                        as="li"
                        label={g.name}
                        description={`${membersOf(g.id).length.toLocaleString('en-US')} people · ${own.length} ${own.length === 1 ? 'budget' : 'budgets'} · Owner: ${personName(g.owner)}`}
                        startContent={<EntityAvatar id={g.id} kind="group" name={g.name} />}
                        isDisabled={own.length === 0}
                        onClick={() => own[0] && onOpenBudget(own.find(b => b.type === 'Shared') ?? own[0])}
                      />
                    );
                  })}
                </List>
              )}
              {found.budgets.length > 0 && (
                <List
                  header={
                    <Text type="label" color="secondary">
                      Budgets ({found.budgets.length})
                    </Text>
                  }
                >
                  {found.budgets.map(b => (
                    <Item
                      key={b.id}
                      as="li"
                      label={b.name}
                      description={`${b.type} · ${usd(b.limitUsd)}${b.type === 'Per user' && b.people > 1 ? ' each' : ''} · ${b.action} · ${b.status}`}
                      startContent={<Icon icon={BudgetsIcon} color="secondary" />}
                      onClick={() => open(b)}
                    />
                  ))}
                </List>
              )}
            </VStack>
          )}
        </Card>
      ) : (
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          hasHover
          emptyState={
            <EmptyState isCompact title="No budgets match" description="Clear the filters to see every budget." />
          }
        />
      )}
    </VStack>
  );
}

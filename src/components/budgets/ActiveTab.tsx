'use client';

import {useMemo} from 'react';
import {useRouter} from 'next/navigation';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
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
import {useToast} from '@astryxdesign/core/Toast';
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
import {BudgetsIcon, MoreIcon, ViewIcon, EditIcon, DuplicateIcon, LinkIcon, DeleteIcon} from '../icons';
import {Consumed, KindMark} from './parts';
import {EntityAvatar} from '@/components/EntityAvatar';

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
  const toast = useToast();
  const router = useRouter();
  const {budgets} = useBudgets();
  const {filters, setFilters} = useUi();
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
      budgets.filter(
        b =>
          (!status || b.status === status) &&
          (kind === 'All' || b.kind === kind) &&
          (type === 'All' || b.type === type) &&
          (action === 'All' || b.action === action),
      ),
    [budgets, status, kind, type, action],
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
            <Button variant="ghost" size="sm" label={b.name} tooltip="View details" onClick={() => open(b)} />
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
    key: 'type',
    header: 'Type',
    width: proportional(0.75, {minWidth: 72}),
    renderCell: b => <Text textWrap="nowrap">{b.type}</Text>,
  },
    {
      key: 'consumedPercent',
      header: 'Consumed',
      width: proportional(1.5, {minWidth: 140}),
      renderCell: b => (
        <Consumed
          name={b.name}
          percent={b.consumedPercent}
          caption={`${b.status} · ${b.type === 'Per user' && b.people > 1 ? 'highest ' : ''}${b.consumedPercent}% consumed`}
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
      key: 'action',
      header: 'Action',
      width: proportional(0.7, {minWidth: 64}),
      renderCell: b => <Text textWrap="nowrap">{b.action}</Text>,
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
            {label: 'View details', icon: <Icon icon={ViewIcon} />, onClick: () => open(b)},
            {label: 'Edit budget', icon: <Icon icon={EditIcon} />, onClick: () => router.push(`/budgets/${b.id}/edit`)},
            {label: 'Duplicate', icon: <Icon icon={DuplicateIcon} />, onClick: () => router.push(`/budgets/new?from=${b.id}`)},
            {label: 'Copy link', icon: <Icon icon={LinkIcon} />, onClick: () => toast({body: 'Link copied.'})},
            ...(b.source === 'default'
              ? []
              : [{type: 'divider' as const}, {label: 'Delete budget', icon: <Icon icon={DeleteIcon} />, variant: 'destructive' as const, onClick: () => onDelete(b)}]),
          ]}
        />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={4}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        {statusFilters.map(f => (
          <Token
            key={f}
            label={`${countByStatus(budgets, f)} ${f}`}
            color={status === f ? 'blue' : 'default'}
            description={status === f ? 'Filter on. Press to clear.' : `Show only ${f} budgets`}
            onClick={() => setStatus(status === f ? null : f)}
          />
        ))}
      </HStack>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <TextInput
          type="search"
          label="Search budgets or people"
          isLabelHidden
          placeholder="Search budgets or people"
          value={query}
          onChange={setQuery}
        />
        <Selector label="Kind" isLabelHidden variant="secondary" options={kinds.map(k => ({value: k, label: `Kind: ${k}`}))} value={kind} onChange={v => setKind(v ?? 'All')} />
        <Selector label="Type" isLabelHidden variant="secondary" options={types.map(k => ({value: k, label: `Type: ${k}`}))} value={type} onChange={v => setType(v ?? 'All')} />
        <Selector label="Action" isLabelHidden variant="secondary" options={actions.map(k => ({value: k, label: `Action: ${k}`}))} value={action} onChange={v => setAction(v ?? 'All')} />
      </HStack>

      {found ? (
        <Card padding={2}>
          {found.people.length + found.groups.length + found.budgets.length === 0 ? (
            <EmptyState isCompact title={`Nothing matches "${query}"`} description="Try a person, a group or a budget name." />
          ) : (
            <VStack gap={2}>
              {found.people.length > 0 && (
                <List header={<Text type="label" color="secondary">People ({found.people.length})</Text>}>
                  {found.people.map(p => {
                    const eff = resolve(p.id, budgets).budget;
                    return (
                      <Item
                        key={p.id}
                        as="li"
                        label={p.name}
                        description={`${groupNamesOf(p.id).filter(g => g !== 'Everyone').join(', ') || 'No groups'} · ${
                          eff ? `${usd(eff.limitUsd)} limit from ${eff.source === 'override' ? 'an override' : eff.appliesTo}` : 'No budget'
                        }`}
                        startContent={<EntityAvatar id={p.id} name={p.name} />}
                        onClick={() => onOpenPerson(p.id)}
                      />
                    );
                  })}
                </List>
              )}
              {found.groups.length > 0 && (
                <List header={<Text type="label" color="secondary">Groups ({found.groups.length})</Text>}>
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
                <List header={<Text type="label" color="secondary">Budgets ({found.budgets.length})</Text>}>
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

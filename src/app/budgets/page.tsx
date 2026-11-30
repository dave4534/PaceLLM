'use client';

import {useMemo, useState} from 'react';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, pixel, type TableColumn} from '@astryxdesign/core/Table';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {StatusDot} from '@astryxdesign/core/StatusDot';
import {Token} from '@astryxdesign/core/Token';
import {TextInput} from '@astryxdesign/core/TextInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {budgets, countByStatus, type BudgetRow, type BudgetStatus} from '@/lib/data';
import {usd} from '@/lib/format';
import {PlusIcon} from '@/components/icons';

const statusVariant: Record<BudgetStatus, 'success' | 'warning' | 'error' | 'neutral'> = {
  'Within budget': 'success',
  'Near limit': 'warning',
  Exceeded: 'warning',
  Blocked: 'error',
  'Applies to no one': 'neutral',
};

const barVariant: Record<BudgetStatus, 'neutral' | 'warning' | 'error'> = {
  'Within budget': 'neutral',
  'Near limit': 'warning',
  Exceeded: 'warning',
  Blocked: 'error',
  'Applies to no one': 'neutral',
};

const filters: BudgetStatus[] = ['Blocked', 'Exceeded', 'Near limit'];

const columns: TableColumn<BudgetRow>[] = [
  {
    key: 'name',
    header: 'Name',
    width: pixel(260),
    renderCell: b => (
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold" textWrap="nowrap">{b.name}</Text>
        {b.source === 'default' && <Token size="sm" label="Default" />}
        {b.hardCap && <Token size="sm" label="Hard cap" />}
      </HStack>
    ),
  },
  {
    key: 'appliesTo',
    header: 'Applies to',
    renderCell: b => (
      <VStack gap={0}>
        <Text maxLines={1}>{b.appliesTo}</Text>
        <Text type="supporting" color="secondary">
          {b.people === 1 ? '1 person' : `${b.people.toLocaleString('en-US')} people`}
        </Text>
      </VStack>
    ),
  },
  {key: 'type', header: 'Type'},
  {
    key: 'consumedPercent',
    header: 'Consumed',
    width: pixel(220),
    renderCell: b => (
      <VStack gap={1}>
        <ProgressBar
          label={`${b.name}: ${b.consumedPercent}% consumed`}
          isLabelHidden
          value={Math.min(b.consumedPercent, 100)}
          variant={barVariant[b.status]}
        />
        <Text type="supporting" hasTabularNumbers>
          {b.type === 'Per user' && b.people > 1
            ? `Highest: ${b.consumedPercent}% consumed`
            : `${b.consumedPercent}% consumed`}
        </Text>
      </VStack>
    ),
  },
  {
    key: 'limitUsd',
    header: 'Limit',
    align: 'end',
    renderCell: b => (
      <Text hasTabularNumbers>
        {usd(b.limitUsd)}
        {b.type === 'Per user' ? ' each' : ''}
      </Text>
    ),
  },
  {key: 'action', header: 'Action'},
  {
    key: 'status',
    header: 'Status',
    width: pixel(170),
    renderCell: b => (
      <HStack gap={2} vAlign="center">
        <StatusDot variant={statusVariant[b.status]} label={b.status} />
        <Text textWrap="nowrap">{b.status}</Text>
      </HStack>
    ),
  },
];

export default function BudgetsPage() {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<BudgetStatus | null>(null);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return budgets.filter(
      b =>
        (!status || b.status === status) &&
        (!q || b.name.toLowerCase().includes(q) || b.appliesTo.toLowerCase().includes(q)),
    );
  }, [query, status]);

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <HStack hAlign="between" vAlign="start" gap={4}>
            <VStack gap={1}>
              <Heading level={1}>Budgets</Heading>
              <Text color="secondary">All budgets reset Dec 1 · Amounts in USD</Text>
            </VStack>
            <Button variant="primary" label="Add budget" icon={<Icon icon={PlusIcon} />} />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={4}>
            <HStack gap={3} vAlign="center" wrap="wrap" hAlign="between">
              <HStack gap={2} vAlign="center" wrap="wrap">
                {filters.map(f => (
                  <Token
                    key={f}
                    label={`${countByStatus(budgets, f)} ${f}`}
                    color={status === f ? 'blue' : 'default'}
                    description={status === f ? 'Filter on. Press to clear.' : `Show only ${f} budgets`}
                    onClick={() => setStatus(status === f ? null : f)}
                  />
                ))}
              </HStack>
              <TextInput
                type="search"
                label="Search budgets or people"
                isLabelHidden
                placeholder="Search budgets or people"
                value={query}
                onChange={setQuery}
              />
            </HStack>
            <Table
              data={rows}
              columns={columns}
              idKey="id"
              hasHover
              emptyState={
                <EmptyState
                  isCompact
                  title="No budgets match"
                  description="Clear the search or the status filter to see every budget."
                />
              }
            />
          </VStack>
        </LayoutContent>
      }
    />
  );
}

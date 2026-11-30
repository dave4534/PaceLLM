'use client';

import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {agentActions, shortDate, type AgentAction} from '@/lib/data';
import {AgentIcon, MoreIcon, SparkleIcon} from '../icons';

const statuses = ['All', 'Approved', 'Escalated', 'Alerted'];

export function ResolvedTab({onOpenPerson}: {onOpenPerson: (personId: string) => void}) {
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [undone, setUndone] = useState<string[]>([]);
  const q = query.trim().toLowerCase();

  const rows = agentActions.filter(
    a =>
      (status === 'All' || a.status === status) &&
      (!q || `${a.type} ${a.what_happened} ${a.what_the_agent_did}`.toLowerCase().includes(q)),
  );

  const columns: TableColumn<AgentAction>[] = [
    {
      key: 'type',
      header: 'Type',
      width: proportional(2.3, {minWidth: 240}),
      renderCell: a => (
        <VStack gap={0.5}>
          <Text weight="semibold">{a.type}</Text>
          <Text type="supporting" color="secondary" maxLines={2}>
            {a.what_happened}
          </Text>
        </VStack>
      ),
    },
    {
      key: 'what_the_agent_did',
      header: 'What the agent did',
      width: proportional(1.9, {minWidth: 200}),
      renderCell: a => (
        <HStack gap={2} vAlign="start">
          <Icon icon={AgentIcon} color="secondary" />
          <Text maxLines={2}>{undone.includes(a.id) ? 'Undone by you.' : a.what_the_agent_did}</Text>
        </HStack>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      width: proportional(0.85, {minWidth: 90}),
      renderCell: a => <Text>{undone.includes(a.id) ? 'Undone' : a.status}</Text>,
    },
    {
      key: 'basis',
      header: 'Basis',
      width: proportional(1.2, {minWidth: 130}),
      renderCell: a => <Token size="sm" color="blue" icon={<Icon icon={SparkleIcon} />} label={a.basis} />,
    },
    {
      key: 'date',
      header: 'When',
      width: proportional(0.7, {minWidth: 70}),
      renderCell: a => <Text textWrap="nowrap">{shortDate(a.date)}</Text>,
    },
    {
      key: 'id',
      header: '',
      width: proportional(0.4, {minWidth: 48}),
      renderCell: a => (
        <MoreMenu
          label={`More actions for ${a.type}, ${shortDate(a.date)}`}
          icon={<Icon icon={MoreIcon} />}
          alignment="end"
          items={[
            {
              label: 'View',
              isDisabled: !a.about.person,
              onClick: () => a.about.person && onOpenPerson(a.about.person),
            },
            {
              label: 'Undo',
              isDisabled: a.status !== 'Approved' || undone.includes(a.id),
              onClick: () => {
                setUndone([...undone, a.id]);
                toast({body: 'Undone. The earlier budget applies again.'});
              },
            },
          ]}
        />
      ),
    },
  ];

  return (
    <VStack gap={4}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <TextInput type="search" label="Search" isLabelHidden placeholder="Search" value={query} onChange={setQuery} />
        <Selector
          label="Status"
          isLabelHidden
          variant="secondary"
          options={statuses.map(s => ({value: s, label: `Status: ${s}`}))}
          value={status}
          onChange={v => setStatus(v ?? 'All')}
        />
      </HStack>
      <Table
        data={rows}
        columns={columns}
        idKey="id"
        hasHover
        verticalAlign="top"
        emptyState={<EmptyState isCompact title="Nothing matches" description="Clear the search or the status filter." />}
      />
    </VStack>
  );
}

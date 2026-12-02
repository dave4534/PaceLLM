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
import {ChipIcon} from '../chip';
import {actionWho, agentActions, shortDate, timeAgo, type AgentAction} from '@/lib/data';
import {MoreIcon, SparkleIcon, UndoIcon, ViewIcon} from '../icons';
import {EntityAvatar} from '@/components/EntityAvatar';
import {AgentRulesCard} from './AgentRules';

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
      (!q || `${actionWho(a).name} ${a.type} ${a.what_happened} ${a.agent_did_short}`.toLowerCase().includes(q)),
  );

  const columns: TableColumn<AgentAction>[] = [
    {
      // Who asked, or, with no request, the person, agent or group it is about (Dave, 2026-12-01).
      key: 'who',
      header: 'Who',
      width: proportional(1.3, {minWidth: 140}),
      renderCell: a => {
        const w = actionWho(a);
        return (
          <HStack gap={2} vAlign="center">
            <EntityAvatar id={w.id} name={w.name} />
            <Text>{w.name}</Text>
          </HStack>
        );
      },
    },
    {
      key: 'what_the_agent_did',
      header: 'What the agent did',
      width: proportional(1.7, {minWidth: 150}),
      // Six words at most (agent_did_short in the data).
      renderCell: a => <Text>{undone.includes(a.id) ? 'Undone by you' : a.agent_did_short}</Text>,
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
      width: proportional(1.4, {minWidth: 140}),
      renderCell: a => <Token size="sm" color="blue" icon={<ChipIcon icon={SparkleIcon} />} label={a.basis} />,
    },
    {
      key: 'date',
      header: 'When',
      width: proportional(0.7, {minWidth: 70}),
      renderCell: a => <Text textWrap="nowrap">{timeAgo(a.date)}</Text>,
    },
    {
      key: 'id',
      header: '',
      width: proportional(0.4, {minWidth: 40}),
      // The row's menu sits at the right, centred on the row like the rest of its content.
      renderCell: a => (
        <HStack hAlign="end">
          <MoreMenu
            label={`More actions for ${a.type}, ${shortDate(a.date)}`}
            icon={<Icon icon={MoreIcon} />}
            alignment="end"
            items={[
              {
                label: 'View',
                icon: <Icon icon={ViewIcon} />,
                isDisabled: !a.about.person,
                onClick: () => a.about.person && onOpenPerson(a.about.person),
              },
              {
                label: 'Undo',
                icon: <Icon icon={UndoIcon} />,
                isDisabled: a.status !== 'Approved' || undone.includes(a.id),
                onClick: () => {
                  setUndone([...undone, a.id]);
                  toast({body: 'Undone. The earlier budget applies again.'});
                },
              },
            ]}
          />
        </HStack>
      ),
    },
  ];

  return (
    <VStack gap={6}>
      {/* What the agent may do alone, and Edit rules (Dave, 2026-12-01). */}
      <AgentRulesCard />
      <VStack gap={4}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <TextInput
            type="search"
            label="Search"
            isLabelHidden
            placeholder="Search"
            value={query}
            onChange={setQuery}
          />
          <Selector
            label="Status"
            renderValue={o => `Status: ${o.label}`}
            isLabelHidden
            variant="secondary"
            options={statuses.map(s => ({value: s, label: s}))}
            value={status}
            onChange={v => setStatus(v ?? 'All')}
          />
        </HStack>
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          hasHover
          verticalAlign="middle"
          emptyState={
            <EmptyState isCompact title="Nothing matches" description="Clear the search or the status filter." />
          }
        />
      </VStack>
    </VStack>
  );
}

'use client';

import {askItems, useAskAbout} from '@/assistant/ask';
import {useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {Table, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import {StackItem} from '@astryxdesign/core/Layout';
import {SortSelector} from '@/components/SortSelector';
import {sortDecided} from '@/lib/sorts';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {actionWho, agentActions, firstName, personName, requests, timeAgo, type AgentAction, type Request} from '@/lib/data';
import {usd} from '@/lib/format';
import {useUi, type Decision} from '@/lib/ui';
import {MoreIcon, UndoIcon, ViewIcon} from '../icons';
import {EntityAvatar} from '@/components/EntityAvatar';
import {AgentRulesCard} from './AgentRules';

const statuses = ['All', 'Approved', 'Declined', 'Escalated', 'Alerted'];
const deciders = ['All', 'You', 'Budget agent'];

// One row of Decided: a request Alex answered this session, or something the budget agent did.
// Together they are the record of every decision (Eyal K, 2026-12-06): an approved request can later be
// replaced by a bigger one, so the list keeps what was decided, not only what applies now.
type Row = {
  id: string;
  who: {id: string; name: string};
  what: string;
  status: string;
  by: 'You' | 'Budget agent';
  when: string;
  // For sorting: the moment it was decided, and the name shown in Who.
  at: number;
  name: string;
  search: string;
  action?: AgentAction;
  decision?: Decision;
};

function yourWhat(r: Request, outcome: Decision['outcome']): string {
  const verb = outcome === 'Approved' ? 'Approved' : 'Declined';
  if (r.type === 'raise_budget') return `${verb} ${usd(r.amount_usd)} more a month`;
  if (r.type === 'new_budget') return `${verb} a ${usd(r.amount_usd)} budget`;
  if (r.type === 'transfer' && r.to) return `${verb} moving ${usd(r.amount_usd)} to ${firstName(r.to)}`;
  return `${verb} ${usd(r.amount_usd)} more`;
}

export function DecidedTab({onOpenPerson}: {onOpenPerson: (personId: string) => void}) {
  const toast = useToast();
  const ui = useUi();
  const ask = useAskAbout();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('All');
  const [by, setBy] = useState('All');
  const [undone, setUndone] = useState<string[]>([]);
  const q = query.trim().toLowerCase();

  const yours: Row[] = ui.decisions
    .filter(d => d.outcome !== 'Snoozed')
    .flatMap(d => {
      const r = requests.find(x => x.id === d.id);
      if (!r) return [];
      const name = personName(r.requester);
      const what = yourWhat(r, d.outcome);
      return [{id: `you_${d.id}`, who: {id: r.requester, name}, what, status: d.outcome, by: 'You' as const, when: 'Today', at: d.at, name, search: `${name} ${what}`, decision: d}];
    });
  const agents: Row[] = agentActions.map(a => {
    const w = actionWho(a);
    return {
      id: a.id,
      who: w,
      what: undone.includes(a.id) ? 'Undone by you' : a.agent_did_short,
      status: undone.includes(a.id) ? 'Undone' : a.status,
      by: 'Budget agent' as const,
      when: timeAgo(a.date),
      at: Date.parse(a.date),
      name: w.name,
      search: `${w.name} ${a.type} ${a.what_happened} ${a.agent_did_short}`,
      action: a,
    };
  });
  const rows = sortDecided(
    [...yours, ...agents].filter(
      r =>
        (status === 'All' || r.status === status) &&
        (by === 'All' || r.by === by) &&
        (!q || r.search.toLowerCase().includes(q)),
    ),
    ui.sorts.decided,
  );

  const columns: TableColumn<Row>[] = [
    {
      // Who asked, or, with no request, the person, agent or group it is about (Dave, 2026-12-01).
      key: 'who',
      header: 'Who',
      width: proportional(1.3, {minWidth: 140}),
      renderCell: r => (
        <HStack gap={2} vAlign="center">
          <EntityAvatar id={r.who.id} name={r.who.name} />
          <Text>{r.who.name}</Text>
        </HStack>
      ),
    },
    {
      key: 'what',
      header: 'What was decided',
      width: proportional(1.7, {minWidth: 150}),
      // Six words at most (agent_did_short in the data).
      renderCell: r => <Text>{r.what}</Text>,
    },
    {
      key: 'status',
      header: 'Status',
      width: proportional(0.85, {minWidth: 90}),
      renderCell: r => <Text>{r.status}</Text>,
    },
    {
      key: 'by',
      header: 'Decided by',
      width: proportional(0.9, {minWidth: 110}),
      renderCell: r => <Text>{r.by}</Text>,
    },
    {
      key: 'basis',
      header: 'Basis',
      width: proportional(1.4, {minWidth: 140}),
      renderCell: r =>
        // Plain text, no chip or icon (Dave, 2026-12-07): the basis is a fact, not a status.
        r.action ? (
          <Text>{r.action.basis}</Text>
        ) : (
          <Text color="secondary">Your decision</Text>
        ),
    },
    {
      key: 'when',
      header: 'When',
      width: proportional(0.7, {minWidth: 70}),
      renderCell: r => <Text textWrap="nowrap">{r.when}</Text>,
    },
    {
      key: 'id',
      header: '',
      width: proportional(0.4, {minWidth: 40}),
      // The row's menu sits at the right, centred on the row like the rest of its content.
      renderCell: r => {
        const person = r.decision ? r.who.id : r.action?.about.person;
        return (
          <HStack hAlign="end">
            <MoreMenu
              label={`More actions for ${r.who.name}, ${r.what}`}
              icon={<Icon icon={MoreIcon} />}
              alignment="end"
              items={[
                ...askItems(ask, `Tell me about this decision: ${r.who.name}, ${r.what}.`),
                {
                  label: 'View budgets',
                  icon: <Icon icon={ViewIcon} />,
                  isDisabled: !person,
                  onClick: () => person && onOpenPerson(person),
                },
                {
                  label: 'Undo',
                  icon: <Icon icon={UndoIcon} />,
                  isDisabled: r.decision ? false : r.status !== 'Approved',
                  onClick: () => {
                    if (r.decision) {
                      ui.undecide(r.decision.id);
                      toast({body: `Undone. ${firstName(r.who.id)}'s request is back in Needs review.`});
                      return;
                    }
                    setUndone([...undone, r.id]);
                    toast({body: 'Undone. The earlier budget applies again.'});
                  },
                },
              ]}
            />
          </HStack>
        );
      },
    },
  ];

  return (
    <VStack gap={6}>
      {/* What the agent may do alone, and Edit rules (Dave, 2026-12-01). */}
      <AgentRulesCard />
      <VStack gap={4}>
        <HStack gap={2} vAlign="start">
          <StackItem size="fill">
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
          <Selector
            label="Decided by"
            renderValue={o => `Decided by: ${o.label}`}
            isLabelHidden
            variant="secondary"
            options={deciders.map(s => ({value: s, label: s}))}
            value={by}
            onChange={v => setBy(v ?? 'All')}
          />
        </HStack>
          </StackItem>
          <SortSelector list="decided" />
        </HStack>
        <Table
          data={rows}
          columns={columns}
          idKey="id"
          hasHover
          verticalAlign="middle"
          emptyState={
            <EmptyState isCompact title="Nothing matches" description="Clear the search or the filters." />
          }
        />
      </VStack>
    </VStack>
  );
}

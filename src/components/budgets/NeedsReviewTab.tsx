'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {Table, pixel, proportional, type TableColumn} from '@astryxdesign/core/Table';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {impactOf, recommend, type Impact} from '@/lib/recommend';
import {useBudgets} from '@/lib/store';
import {escalationTag, firstName, groups, personName, timeAgo, type Request} from '@/lib/data';
import {usd} from '@/lib/format';
import {
  AmountIcon,
  DeclineIcon,
  FlagIcon,
  InfoIcon,
  MoreIcon,
  PhoneIcon,
  SlackIcon,
  SnoozeIcon,
  SparkleIcon,
  ViewIcon,
  WarningIcon,
} from '../icons';
import {ChipIcon} from '../chip';
import {useState} from 'react';
import {CallAgentDialog} from './CallAgentDialog';
import {approvedText} from '@/lib/phone-call';
import {EntityAvatar} from '@/components/EntityAvatar';

const kindLabel = {
  more_for_person: 'Exception request',
  more_for_group: 'Group request',
  transfer: 'Transfer request',
  raise_budget: 'Budget change request',
  new_budget: 'New budget request',
} as const;

const groupName = (r: Request) => groups.get(r.group ?? '')?.name ?? 'the group';

function question(r: Request): string {
  if (r.type === 'transfer' && r.to) {
    return `Approve moving ${usd(r.amount_usd)} from ${firstName(r.requester)} to ${firstName(r.to)}?`;
  }
  if (r.type === 'more_for_group') {
    return `Approve ${usd(r.amount_usd)} more for ${groupName(r)} this month?`;
  }
  if (r.type === 'raise_budget') {
    return `Raise ${groupName(r)}'s shared budget by ${usd(r.amount_usd)} a month?`;
  }
  if (r.type === 'new_budget') {
    return `Add a ${usd(r.amount_usd)} monthly budget for ${groupName(r)}?`;
  }
  return `Approve ${usd(r.amount_usd)} more for ${firstName(r.requester)} this month?`;
}

// Impact chips use the same three levels as Suggested actions: a colour, an icon and words, never colour alone.
const impactLook: Record<Impact['level'], {color: 'gray' | 'orange' | 'red'; icon: typeof InfoIcon}> = {
  info: {color: 'gray', icon: InfoIcon},
  warning: {color: 'orange', icon: WarningIcon},
  critical: {color: 'red', icon: FlagIcon},
};

// Needs review is a table (Dave picked option D, 2026-12-01): one row per request, no expanded state.
// The long Reason, Needs you because and Agent suggests text became short chips.
export function NeedsReviewTab({
  items,
  onDecide,
  onOpenPerson,
}: {
  items: Request[];
  onDecide: (id: string) => void;
  onOpenPerson: (personId: string) => void;
}) {
  const toast = useToast();
  const {budgets} = useBudgets();
  const [callOpen, setCallOpen] = useState(false);
  const [callKey, setCallKey] = useState(0);

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing needs your decision"
        description="The budget agent handles small requests alone. Anything outside its policy lands here."
      />
    );
  }

  const columns: TableColumn<Request>[] = [
    {
      // Who asked and what kind of request, above the question (Dave, 2026-12-01).
      key: 'request',
      header: 'Request',
      width: proportional(1, {minWidth: 200}),
      renderCell: r => {
        const name = personName(r.requester);
        return (
          <VStack gap={1}>
            {/* One line that wraps as text, so a narrow column never leaves a bullet hanging. */}
            <HStack gap={2} vAlign="center">
              <EntityAvatar id={r.requester} name={name} />
              <Text color="secondary">
                <Text weight="semibold" color="primary">
                  {r.type === 'transfer' && r.to ? `${name} to ${personName(r.to)}` : name}
                </Text>
                {` • ${kindLabel[r.type]} • ${timeAgo(r.created_at)}`}
              </Text>
            </HStack>
            <Text weight="semibold">{question(r)}</Text>
          </VStack>
        );
      },
    },
    {
      // What waiting costs, then why the agent could not decide alone: two short chips.
      key: 'why',
      header: 'Why it needs you',
      width: pixel(220),
      renderCell: r => {
        const i = impactOf(r, budgets);
        const look = impactLook[i.level];
        return (
          <VStack gap={2} hAlign="start">
            <Token size="sm" color={look.color} icon={<ChipIcon icon={look.icon} />} label={i.label} />
            <Token size="sm" label={escalationTag(r)} />
          </VStack>
        );
      },
    },
    {
      // The agent's pick sits right above the buttons that act on it, so the row fits beside Pace Assistant.
      key: 'id',
      header: 'Agent suggests',
      width: pixel(210),
      renderCell: r => {
        const who = firstName(r.requester);
        return (
          <VStack gap={2} hAlign="start">
            <Token size="sm" color="blue" icon={<ChipIcon icon={SparkleIcon} />} label={recommend(r, budgets).pick} />
            <HStack gap={2} vAlign="center">
              <Button
                label={`Follow up with ${who} on Slack`}
                isIconOnly
                icon={<Icon icon={SlackIcon} />}
                onClick={() => toast({body: `Opened a Slack thread with ${who}.`})}
              />
              <Button
                variant="approve"
                label="Approve"
                onClick={() => {
                  onDecide(r.id);
                  toast({body: approvedText(r)});
                }}
              />
              <MoreMenu
                label={`More actions for ${who}'s request`}
                icon={<Icon icon={MoreIcon} />}
                variant="secondary"
                alignment="end"
                items={[
                  {
                    label: 'Approve a different amount',
                    icon: <Icon icon={AmountIcon} />,
                    onClick: () =>
                      toast({
                        body: 'This step comes with the edit budget screens.',
                      }),
                  },
                  {
                    label: `View ${who}'s budgets`,
                    icon: <Icon icon={ViewIcon} />,
                    onClick: () => onOpenPerson(r.requester),
                  },
                  {
                    label: 'Snooze 1 day',
                    icon: <Icon icon={SnoozeIcon} />,
                    onClick: () => {
                      onDecide(r.id);
                      toast({body: `Snoozed until tomorrow.`});
                    },
                  },
                  {type: 'divider'},
                  {
                    label: 'Decline',
                    icon: <Icon icon={DeclineIcon} />,
                    variant: 'destructive',
                    onClick: () => {
                      onDecide(r.id);
                      toast({body: `Declined. ${who} was told in Slack.`});
                    },
                  },
                ]}
              />
            </HStack>
          </VStack>
        );
      },
    },
  ];

  return (
    <VStack gap={4}>
      <HStack hAlign="between" vAlign="center" gap={3}>
        <Heading level={2}>Needs your decision ({items.length})</Heading>
        <Button
          label="Set up call agent"
          icon={<Icon icon={PhoneIcon} />}
          onClick={() => {
            setCallKey(k => k + 1);
            setCallOpen(true);
          }}
        />
      </HStack>
      <CallAgentDialog key={callKey} count={items.length} isOpen={callOpen} onClose={() => setCallOpen(false)} />
      <Table data={items} columns={columns} idKey="id" hasHover verticalAlign="middle" />
    </VStack>
  );
}

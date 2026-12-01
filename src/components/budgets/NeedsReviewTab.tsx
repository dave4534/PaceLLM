'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {recommend} from '@/lib/recommend';
import {useBudgets} from '@/lib/store';
import {escalationReason, firstName, groups, personName, timeAgo, type Request} from '@/lib/data';
import {usd} from '@/lib/format';
import {AmountIcon, DeclineIcon, MoreIcon, PhoneIcon, SlackIcon, SnoozeIcon, SparkleSoloFillIcon, ViewIcon} from '../icons';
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
  // "Agent suggests" starts where the action buttons start (Dave, 2026-12-01), so it takes their width.
  const [actionsWidth, setActionsWidth] = useState<number | undefined>(undefined);
  const measure = (el: HTMLElement | null) => {
    if (el && el.offsetWidth !== actionsWidth) setActionsWidth(el.offsetWidth);
  };

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing needs your decision"
        description="The budget agent handles small requests alone. Anything outside its policy lands here."
      />
    );
  }

  return (
    // 24 px from the heading to the first request and between requests (Dave, 2026-12-01).
    <VStack gap={6}>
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
      {items.map(r => {
        const name = personName(r.requester);
        const who = firstName(r.requester);
        return (
          <Card key={r.id}>
            <VStack gap={2}>
              {/* Top line: who, what kind, when on the left; the actions on the right, centred on this line (Dave, 2026-12-01). */}
              <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
                {/* Who, what kind, when: three items split by a large bullet. */}
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <EntityAvatar id={r.requester} name={name} />
                  <Text weight="semibold">
                    {r.type === 'transfer' && r.to ? `${name} to ${personName(r.to)}` : name}
                  </Text>
                  <Text color="secondary" aria-hidden>
                    •
                  </Text>
                  <Text color="secondary">{kindLabel[r.type]}</Text>
                  <Text color="secondary" aria-hidden>
                    •
                  </Text>
                  <Text color="secondary">{timeAgo(r.created_at)}</Text>
                </HStack>
                <HStack ref={measure} gap={2} vAlign="center">
                  <Button
                    label="Follow up on Slack"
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
                      {label: 'Approve a different amount', icon: <Icon icon={AmountIcon} />, onClick: () => toast({body: 'This step comes with the edit budget screens.'})},
                      {label: `View ${who}'s budgets`, icon: <Icon icon={ViewIcon} />, onClick: () => onOpenPerson(r.requester)},
                      {label: 'Snooze 1 day', icon: <Icon icon={SnoozeIcon} />, onClick: () => { onDecide(r.id); toast({body: `Snoozed until tomorrow.`}); }},
                      {type: 'divider'},
                      {label: 'Decline', icon: <Icon icon={DeclineIcon} />, variant: 'destructive', onClick: () => { onDecide(r.id); toast({body: `Declined. ${who} was told in Slack.`}); }},
                    ]}
                  />
                </HStack>
              </HStack>
              {/* 12 px from the question to the key-value items; each item at most 100 px wide (Dave, 2026-12-01). */}
              <VStack gap={3}>
                <Heading level={3}>{question(r)}</Heading>
                <HStack hAlign="between" vAlign="start" gap={6}>
                  <HStack gap={6} vAlign="start">
                    <MetadataList label={{position: 'top'}}>
                      <MetadataListItem label="Reason">
                        <VStack maxWidth={200}>
                          <Text>&ldquo;{r.reason}&rdquo;</Text>
                        </VStack>
                      </MetadataListItem>
                    </MetadataList>
                    <MetadataList label={{position: 'top'}}>
                      <MetadataListItem label="Needs you because">
                        <VStack maxWidth={200}>
                          <Text>{escalationReason(r)}</Text>
                        </VStack>
                      </MetadataListItem>
                    </MetadataList>
                  </HStack>
                  {/* Agent suggests (Dave, 2026-12-01): a light blue box with 12 px of padding, spanning from the left of
                      "Follow up on Slack" to the right of the menu button. One solid sparkle on the left; the advice lines
                      up with its title, not with the icon. */}
                  <Card variant="blue" padding={3} width={actionsWidth}>
                    <HStack gap={2} vAlign="start">
                      <Icon icon={SparkleSoloFillIcon} color="blue" />
                      <VStack gap={1}>
                        <Text weight="semibold">Agent suggests</Text>
                        <Text>{recommend(r, budgets).text}</Text>
                      </VStack>
                    </HStack>
                  </Card>
                </HStack>
              </VStack>
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}

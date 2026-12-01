'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {ChipIcon} from '../chip';
import {escalationReason, firstName, groups, personName, timeAgo, type Request} from '@/lib/data';
import {usd} from '@/lib/format';
import {AmountIcon, DeclineIcon, InfoIcon, MoreIcon, SlackIcon, SnoozeIcon, ViewIcon} from '../icons';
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

  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing needs your decision"
        description="The budget agent handles small requests alone. Anything outside its policy lands here."
      />
    );
  }

  return (
    <VStack gap={3}>
      <Heading level={2}>Needs your decision ({items.length})</Heading>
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
                <HStack gap={2} vAlign="center">
                  <Button
                    variant="approve"
                    label="Approve"
                    onClick={() => {
                      onDecide(r.id);
                      toast({
                        body:
                          r.type === 'transfer' && r.to
                            ? `${usd(r.amount_usd)} moved from ${who} to ${firstName(r.to)} until Dec 1.`
                            : r.type === 'more_for_group'
                              ? `${groupName(r)} raised by ${usd(r.amount_usd)} until Dec 1.`
                              : r.type === 'raise_budget'
                                ? `${groupName(r)} · Shared raised by ${usd(r.amount_usd)} a month from Dec 1.`
                                : r.type === 'new_budget'
                                  ? `Added a ${usd(r.amount_usd)} monthly budget for ${groupName(r)} from Dec 1.`
                                  : `Approved: ${usd(r.amount_usd)} more for ${who} until Dec 1.`,
                      });
                    }}
                  />
                  <Button
                    label="Follow up on Slack"
                    icon={<Icon icon={SlackIcon} />}
                    onClick={() => toast({body: `Opened a Slack thread with ${who}.`})}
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
              <Heading level={3}>{question(r)}</Heading>
              <Text color="secondary">&ldquo;{r.reason}&rdquo;</Text>
              <HStack gap={2} wrap="wrap">
                <Token size="sm" color="blue" icon={<ChipIcon icon={InfoIcon} />} label={escalationReason(r)} />
              </HStack>
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}

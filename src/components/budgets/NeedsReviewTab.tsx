'use client';

import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Avatar} from '@astryxdesign/core/Avatar';
import {Token} from '@astryxdesign/core/Token';
import {MoreMenu} from '@astryxdesign/core/MoreMenu';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {escalationReason, firstName, groups, personName, shortDate, type Request} from '@/lib/data';
import {usd} from '@/lib/format';
import {InfoIcon, MoreIcon, SlackIcon} from '../icons';

const kindLabel = {
  more_for_person: 'Exception request',
  more_for_group: 'Group request',
  transfer: 'Transfer request',
} as const;

function question(r: Request): string {
  if (r.type === 'transfer' && r.to) {
    return `Approve moving ${usd(r.amount_usd)} from ${firstName(r.requester)} to ${firstName(r.to)}?`;
  }
  if (r.type === 'more_for_group') {
    return `Approve ${usd(r.amount_usd)} more for ${groups.get(r.group ?? '')?.name ?? 'the group'} this month?`;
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
            <HStack gap={4} hAlign="between" vAlign="center" wrap="wrap">
              <VStack gap={2}>
                <HStack gap={2} vAlign="center" wrap="wrap">
                  <Avatar name={name} size="sm" tooltip={false} />
                  <Text weight="semibold">
                    {r.type === 'transfer' && r.to ? `${name} to ${personName(r.to)}` : name}
                  </Text>
                  <Text color="secondary">
                    {kindLabel[r.type]} · {shortDate(r.created_at)}
                  </Text>
                </HStack>
                <Heading level={3}>{question(r)}</Heading>
                <Text color="secondary">&ldquo;{r.reason}&rdquo;</Text>
                <HStack gap={2} wrap="wrap">
                  <Token size="sm" color="blue" icon={<Icon icon={InfoIcon} />} label={escalationReason(r)} />
                </HStack>
              </VStack>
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
                            ? `${groups.get(r.group ?? '')?.name} raised by ${usd(r.amount_usd)} until Dec 1.`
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
                    {label: 'Approve a different amount', onClick: () => toast({body: 'This step comes with the edit budget screens.'})},
                    {label: 'Ask the manager', onClick: () => toast({body: `Asked ${personName(r.approver)} in Slack.`})},
                    {label: `View ${who}'s budgets`, onClick: () => onOpenPerson(r.requester)},
                    {label: 'Snooze 1 day', onClick: () => { onDecide(r.id); toast({body: `Snoozed until tomorrow.`}); }},
                    {type: 'divider'},
                    {label: 'Decline', variant: 'destructive', onClick: () => { onDecide(r.id); toast({body: `Declined. ${who} was told in Slack.`}); }},
                  ]}
                />
              </HStack>
            </HStack>
          </Card>
        );
      })}
    </VStack>
  );
}

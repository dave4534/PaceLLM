'use client';

import {useState, type ComponentProps} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {TextArea} from '@astryxdesign/core/TextArea';
import {RadioList, RadioListItem} from '@astryxdesign/core/RadioList';
import {DateInput} from '@astryxdesign/core/DateInput';
import {useToast} from '@astryxdesign/core/Toast';
import type {BudgetRow} from '@/lib/data';
import {SlackIcon} from '../icons';

// The mock data's today is Nov 30 (data/README.md), so the first date a deletion can be scheduled for is Dec 1.
const FIRST_DATE = '2026-12-01' as const;
const longDate = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {month: 'short', day: 'numeric'});

// Deleting a budget from Edit budget needs someone's approval, so this sends a request instead of deleting.
// The admin says why, and whether it goes right after approval or on a date (a scheduled deletion).
// The parent gives it a new key each time it opens, so it always starts clean.
export function DeleteRequestDialog({
  budget,
  isOpen,
  onClose,
  onSent,
}: {
  budget: BudgetRow | null;
  isOpen: boolean;
  onClose: () => void;
  onSent?: () => void;
}) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [when, setWhen] = useState<'approval' | 'date'>('approval');
  const [date, setDate] = useState<ComponentProps<typeof DateInput>['value']>(undefined);
  const [left, setLeft] = useState({reason: false});
  if (!budget) return null;

  const n = budget.people;
  const who = n === 1 ? '1 person' : `${n.toLocaleString('en-US')} people`;
  const fallback =
    budget.type === 'Shared pool'
      ? `If approved, ${who} stop counting toward this shared pool. Their own limits stay the same.`
      : n === 0
        ? 'It applies to no one right now.'
        : `If approved, ${who} ${n === 1 ? 'falls' : 'fall'} back to their next budget, mostly the org default.`;

  const errors = {
    reason: !reason.trim() ? 'Enter a reason for the approver.' : null,
    date: when === 'date' && !date ? 'Pick a date.' : null,
  };
  const missing = [errors.reason && 'a reason', errors.date && 'a date'].filter(Boolean) as string[];
  const blockedReason = missing.length ? `To send, add ${missing.join(' and ')}.` : undefined;

  const send = () => {
    if (missing.length) return;
    const timing = when === 'date' && date ? `If approved, it is deleted on ${longDate(date)}.` : 'If approved, it is deleted right away.';
    // A longer read than most toasts, so it stays up 12 seconds, not 5.
    toast({body: `Request sent to #finance-approvals. ${timing} ${budget.name} stays as it is until then.`, autoHideDuration: 12000});
    onClose();
    onSent?.();
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={520} purpose="form">
      <Layout
        header={<DialogHeader title={`Request to delete ${budget.name}`} onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={4}>
              <Text color="secondary">Deleting a budget needs approval. {fallback}</Text>
              <TextArea
                label="Reason"
                value={reason}
                onChange={setReason}
                onBlur={() => setLeft({reason: true})}
                rows={3}
                isRequired
                description="The approver sees this in Slack."
                placeholder="For example: the team moved to the Platform budget."
                status={left.reason && errors.reason ? {type: 'error', message: errors.reason} : undefined}
              />
              <RadioList label="When to delete" value={when} onChange={v => setWhen(v as 'approval' | 'date')} isRequired>
                <RadioListItem value="approval" label="Right after approval" />
                <RadioListItem value="date" label="On a date" description="Scheduled. Stays live until then." />
              </RadioList>
              {when === 'date' && (
                <DateInput
                  label="Delete on"
                  value={date}
                  onChange={setDate}
                  min={FIRST_DATE}
                  isRequired
                  presentation="popover"
                  description="Deleted at the start of that day."
                />
              )}
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end" gap={2}>
              <Button label="Cancel" onClick={onClose} />
              <Button
                variant="primary"
                label="Submit request"
                icon={<Icon icon={SlackIcon} />}
                isDisabled={missing.length > 0}
                tooltip={blockedReason}
                onClick={send}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

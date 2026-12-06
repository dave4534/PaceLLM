'use client';

import {useMemo, useState} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Tokenizer} from '@astryxdesign/core/Tokenizer';
import {groups} from '@/lib/data';
import {usd} from '@/lib/format';
import {RECIPIENT_ROLES, isOverride, recipientsOf, type AlertDef, type Draft} from '@/lib/draft';
import {PickRow, activePeople, groupItem, matches, personItem, type PickItem} from './pickers';

// The roles that make sense for this budget: each person for a per-user budget, every member for a shared one,
// the owner for an agent's, and budget admins always.
function rolesFor(d: Draft): string[] {
  if (d.target?.kind === 'agent') return ['role:owner', 'role:admins'];
  if (isOverride(d)) return ['role:admins'];
  return [d.type === 'Per user' ? 'role:each' : 'role:members', 'role:admins'];
}
function roleItem(id: string): PickItem {
  return {id, label: RECIPIENT_ROLES[id].label, auxiliaryData: {kind: 'role', ref: id, sub: RECIPIENT_ROLES[id].description}};
}
function recipientItem(id: string): PickItem {
  return RECIPIENT_ROLES[id] ? roleItem(id) : groups.has(id) ? groupItem(id) : personItem(id);
}

// Adds an alert, or edits one when `initial` is given.
// The parent gives it a new key each time it opens, so it always starts clean.
export function AddAlertDialog({
  isOpen,
  onClose,
  onSave,
  limit,
  taken,
  standard,
  initial,
  draft,
  suggested,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (a: AlertDef) => void;
  limit: number | null;
  taken: number[]; // percents other alerts already use
  standard: string; // the standard message for this budget
  initial?: AlertDef;
  draft: Draft;
  suggested: string[]; // people to offer before typing
}) {
  const [percent, setPercent] = useState<number | null>(
    () => initial?.percent ?? [90, 80, 95, 70, 50].find(n => !taken.includes(n)) ?? null,
  );
  const [via, setVia] = useState<AlertDef['via']>(initial?.via ?? 'Slack DM');
  // Who gets it (Eyal, 2026-12-06): the people in the budget, an admin, a department head, a whole group.
  const [recipients, setRecipients] = useState<string[]>(() => recipientsOf(initial ?? {percent: 0, via: 'Slack DM'}, draft));
  const recipientSource = useMemo(
    () => ({
      search: (q: string) =>
        [
          ...rolesFor(draft).map(roleItem),
          ...activePeople().map(personItem),
          ...[...groups.keys()].map(groupItem),
        ].filter(i => matches(i.label, q)),
      bootstrap: () => [...rolesFor(draft).map(roleItem), ...['p_alex', ...suggested.filter(id => id !== 'p_alex')].slice(0, 8).map(personItem)],
    }),
    [draft, suggested],
  );
  const [message, setMessage] = useState(initial?.message ?? standard);
  // An error shows once the admin has left the field, not while they are still typing.
  const [left, setLeft] = useState({percent: false, message: false, recipients: false});

  const errors = {
    percent:
      // Any whole percent up to 999, so "tell me when it ran out" (100%) and "well past it" both work (Eyal, 2026-12-06).
      percent === null || percent < 1 || percent > 999
        ? 'Enter a number from 1 to 999.'
        : taken.includes(percent)
          ? `There is already an alert at ${percent}%.`
          : null,
    recipients: recipients.length === 0 ? 'Add at least one recipient.' : null,
    message: !message.trim() ? 'Enter a message, or reset to the standard message.' : null,
  };
  const isStandard = message.trim() === standard;
  const verb = initial ? 'Save alert' : 'Add alert';

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={520} purpose="form">
      <Layout
        header={<DialogHeader title={initial ? 'Edit alert' : 'Add alert'} onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={4}>
              <NumberInput
                label="Alert at"
                value={percent}
                onChange={setPercent}
                onBlur={() => setLeft(l => ({...l, percent: true}))}
                units="% of the limit"
                min={1}
                max={999}
                isIntegerOnly
                isRequired
                hasAutoFocus
                description={limit && percent ? `= ${usd((limit * percent) / 100)} of ${usd(limit)}` : 'A number from 1 to 999.'}
                status={left.percent && errors.percent ? {type: 'error', message: errors.percent} : undefined}
              />
              <Tokenizer<PickItem>
                label="Recipients"
                placeholder={recipients.length ? 'Add more' : 'Search people and groups'}
                searchSource={recipientSource}
                value={recipients.map(recipientItem)}
                onChange={items => {
                  setRecipients(items.map(i => i.auxiliaryData!.ref));
                  setLeft(l => ({...l, recipients: true}));
                }}
                onBlur={() => setLeft(l => ({...l, recipients: true}))}
                hasEntriesOnFocus
                minQueryLength={0}
                renderItem={item => <PickRow item={item} />}
                emptySearchText="No one by that name"
                isRequired
                description="Who gets this alert."
                status={left.recipients && errors.recipients ? {type: 'error', message: errors.recipients} : undefined}
              />
              <Selector
                label="Send via"
                value={via}
                onChange={v => setVia((v as AlertDef['via']) ?? 'Slack DM')}
                options={[
                  {value: 'Slack DM', label: 'Slack DM', description: 'From the PaceLLM app, with "Ask for more" and "View my usage"'},
                  {value: 'Email', label: 'Email', description: "To each person's work email, with a link to ask for more"},
                ]}
              />
              <VStack gap={1}>
                <TextArea
                  label="Message"
                  value={message}
                  onChange={setMessage}
                  onBlur={() => setLeft(l => ({...l, message: true}))}
                  rows={5}
                  isRequired
                  description="Words in braces fill in per person."
                  status={left.message && errors.message ? {type: 'error', message: errors.message} : undefined}
                />
                <HStack hAlign="between" vAlign="center" gap={2} wrap="wrap">
                  <Text type="supporting" color="secondary">
                    {isStandard ? 'Standard message' : 'Custom message'}
                  </Text>
                  <Button
                    variant="ghost"
                    size="sm"
                    label="Reset to standard message"
                    isDisabled={isStandard}
                    onClick={() => setMessage(standard)}
                  />
                </HStack>
              </VStack>
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end" gap={2}>
              <Button label="Cancel" onClick={onClose} />
              <Button
                variant="primary"
                label={verb}
                isDisabled={Boolean(errors.percent || errors.message || errors.recipients)}
                tooltip={errors.percent ?? errors.recipients ?? errors.message ?? undefined}
                onClick={() => {
                  if (errors.percent || errors.message || errors.recipients || percent === null) return;
                  const custom = !(recipients.length === 1 && recipients[0] === recipientsOf({percent, via}, draft)[0]);
                  onSave({percent, via, ...(isStandard ? {} : {message: message.trim()}), ...(custom ? {recipients} : {})});
                  onClose();
                }}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

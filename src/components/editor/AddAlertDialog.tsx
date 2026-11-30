'use client';

import {useState} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {NumberInput} from '@astryxdesign/core/NumberInput';
import {Selector} from '@astryxdesign/core/Selector';
import {TextArea} from '@astryxdesign/core/TextArea';
import {usd} from '@/lib/format';
import type {AlertDef} from '@/lib/draft';

// Adds an alert, or edits one when `initial` is given.
// The parent gives it a new key each time it opens, so it always starts clean.
export function AddAlertDialog({
  isOpen,
  onClose,
  onSave,
  limit,
  taken,
  audienceLine,
  standard,
  initial,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSave: (a: AlertDef) => void;
  limit: number | null;
  taken: number[]; // percents other alerts already use
  audienceLine: string;
  standard: string; // the standard message for this budget
  initial?: AlertDef;
}) {
  const [percent, setPercent] = useState<number | null>(
    () => initial?.percent ?? [90, 80, 95, 70, 50].find(n => !taken.includes(n)) ?? null,
  );
  const [via, setVia] = useState<AlertDef['via']>(initial?.via ?? 'Slack DM');
  const [message, setMessage] = useState(initial?.message ?? standard);
  // An error shows once the admin has left the field, not while they are still typing.
  const [left, setLeft] = useState({percent: false, message: false});

  const errors = {
    percent:
      percent === null || percent < 1 || percent > 99
        ? 'Enter a number from 1 to 99. At 100% the budget itself acts.'
        : taken.includes(percent)
          ? `There is already an alert at ${percent}%.`
          : null,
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
                max={99}
                isIntegerOnly
                isRequired
                hasAutoFocus
                description={`${limit && percent ? `= ${usd((limit * percent) / 100)} of ${usd(limit)}. ` : ''}${audienceLine}`}
                status={left.percent && errors.percent ? {type: 'error', message: errors.percent} : undefined}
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
                  description="The words people get. Words in braces fill in for each person."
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
                isDisabled={Boolean(errors.percent || errors.message)}
                onClick={() => {
                  if (errors.percent || errors.message || percent === null) return;
                  onSave({percent, via, ...(isStandard ? {} : {message: message.trim()})});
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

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
import {usd} from '@/lib/format';
import type {AlertDef} from '@/lib/draft';

export function AddAlertDialog({
  isOpen,
  onClose,
  onAdd,
  limit,
  taken,
  audienceLine,
}: {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (a: AlertDef) => void;
  limit: number | null;
  taken: number[];
  audienceLine: string;
}) {
  const [percent, setPercent] = useState<number | null>(90);
  const [via, setVia] = useState<AlertDef['via']>('Slack DM');
  const [tried, setTried] = useState(false);

  const error =
    percent === null || percent < 1 || percent > 99
      ? 'Enter a number from 1 to 99. At 100% the budget itself acts.'
      : taken.includes(percent)
        ? `There is already an alert at ${percent}%.`
        : null;

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={480} purpose="form">
      <Layout
        header={<DialogHeader title="Add alert" onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={4}>
              <VStack gap={1}>
                <NumberInput
                  label="Alert at"
                  value={percent}
                  onChange={setPercent}
                  units="% of the limit"
                  min={1}
                  max={99}
                  isIntegerOnly
                  isRequired
                  hasAutoFocus
                  status={tried && error ? {type: 'error', message: error} : undefined}
                />
                <Text type="supporting" color="secondary">
                  {limit && percent ? `= ${usd((limit * percent) / 100)} of ${usd(limit)}. ` : ''}
                  {audienceLine}
                </Text>
              </VStack>
              <Selector
                label="Send via"
                value={via}
                onChange={v => setVia((v as AlertDef['via']) ?? 'Slack DM')}
                options={[
                  {value: 'Slack DM', label: 'Slack DM', description: 'From the PaceLLM app, with "Ask for more" and "View my usage"'},
                  {value: 'Email', label: 'Email', description: "To each person's work email, with a link to ask for more"},
                ]}
              />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider>
            <HStack hAlign="end" gap={2}>
              <Button label="Cancel" onClick={onClose} />
              <Button
                variant="primary"
                label="Add alert"
                onClick={() => {
                  setTried(true);
                  if (error || percent === null) return;
                  onAdd({percent, via});
                  setTried(false);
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

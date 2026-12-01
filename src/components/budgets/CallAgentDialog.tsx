'use client';

import {useEffect, useState} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Selector} from '@astryxdesign/core/Selector';
import {MetadataList, MetadataListItem} from '@astryxdesign/core/MetadataList';
import {useToast} from '@astryxdesign/core/Toast';
import {useAssistant} from '@/assistant/store';
import {personName, type Request} from '@/lib/data';
import {askFor} from '@/lib/phone-call';
import {PhoneIcon} from '../icons';

// The call agent (Dave, 2026-12-01): when a request can't wait, the budget agent phones Alex and asks
// for a yes or no by voice. The number lives on the server; the dialog only shows it masked.
export function CallAgentDialog({items, isOpen, onClose}: {items: Request[]; isOpen: boolean; onClose: () => void}) {
  const toast = useToast();
  const {callAbout} = useAssistant();
  const [info, setInfo] = useState<{ready: boolean; number: string | null} | null>(null);
  const [about, setAbout] = useState<string>(items[0]?.id ?? '');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/call?info=1')
      .then(r => r.json())
      .then(setInfo)
      .catch(() => setInfo({ready: false, number: null}));
  }, [isOpen]);

  const chosen = items.find(r => r.id === about) ?? items[0];
  const blocked = !info?.ready ? 'Phone calls are not connected yet.' : !chosen ? 'Nothing needs your decision.' : undefined;

  const call = async () => {
    if (!chosen || blocked) return;
    setBusy(true);
    const res = await callAbout(chosen.id);
    setBusy(false);
    toast({body: res.ok ? 'The budget agent is calling you now.' : (res.error ?? "The call didn't start.")});
    if (res.ok) onClose();
  };

  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={520} purpose="form">
      <Layout
        header={<DialogHeader title="Call agent" onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={4}>
              <Text color="secondary">
                When a request can&apos;t wait, the budget agent calls you. You approve or decline by voice, and it shows here.
              </Text>
              <MetadataList label={{position: 'top'}}>
                <MetadataListItem label="Calls">
                  <Text>{info === null ? 'Checking' : info.number ?? 'Not connected yet'}</Text>
                </MetadataListItem>
              </MetadataList>
              <Selector
                label="Call about"
                value={chosen?.id ?? ''}
                onChange={v => setAbout(String(v ?? ''))}
                options={items.map(r => ({value: r.id, label: personName(r.requester), description: askFor(r)}))}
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
                label="Call me now"
                icon={<Icon icon={PhoneIcon} />}
                isDisabled={Boolean(blocked) || busy}
                tooltip={blocked}
                onClick={call}
              />
            </HStack>
          </LayoutFooter>
        }
      />
    </Dialog>
  );
}

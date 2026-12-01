'use client';

import {useEffect, useState} from 'react';
import {Dialog, DialogHeader} from '@astryxdesign/core/Dialog';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {TextInput} from '@astryxdesign/core/TextInput';
import {useToast} from '@astryxdesign/core/Toast';
import {useAssistant} from '@/assistant/store';
import {toE164} from '@/lib/phone-call';
import {PhoneIcon} from '../icons';

// The call agent (Dave, 2026-12-01): one phone call where the budget agent goes through every
// request waiting for Alex, so Alex decides them all by voice instead of opening each one.
// The number is typed here, sent only to start the call, and remembered in this browser alone.
const SAVED = 'pace-call-phone';

export function CallAgentDialog({count, isOpen, onClose}: {count: number; isOpen: boolean; onClose: () => void}) {
  const toast = useToast();
  const {callForDecisions} = useAssistant();
  const [ready, setReady] = useState<boolean | null>(null);
  // The parent remounts the dialog each time it opens, so this reads the saved number then.
  const [phone, setPhone] = useState(() => {
    try {
      return localStorage.getItem(SAVED) ?? '';
    } catch {
      return '';
    }
  });
  const [left, setLeft] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    fetch('/api/call?info=1')
      .then(r => r.json())
      .then(i => setReady(Boolean(i.ready)))
      .catch(() => setReady(false));
  }, [isOpen]);

  const phoneError = !phone.trim() ? 'Enter your phone number.' : !toE164(phone) ? 'Enter an Israeli number, like 050-123-4567.' : null;
  const blocked =
    ready === false ? 'Phone calls are not connected yet.' : count === 0 ? 'Nothing needs your decision.' : phoneError ? 'To call, add your phone number.' : undefined;

  const call = async () => {
    if (blocked || busy) return;
    setBusy(true);
    try {
      localStorage.setItem(SAVED, phone);
    } catch {}
    const res = await callForDecisions(phone);
    setBusy(false);
    toast({body: res.ok ? 'The budget agent is calling you now.' : (res.error ?? "The call didn't start.")});
    if (res.ok) onClose();
  };

  const decisions = count === 1 ? '1 decision' : `${count} decisions`;
  return (
    <Dialog isOpen={isOpen} onOpenChange={open => !open && onClose()} width={520} purpose="form">
      <Layout
        header={<DialogHeader title="Call agent" onOpenChange={() => onClose()} />}
        content={
          <LayoutContent>
            <VStack gap={4}>
              <Text color="secondary">
                The budget agent calls you and goes through your {decisions} one by one. You approve, decline or snooze each by voice, and it
                shows here.
              </Text>
              <TextInput
                label="Your phone number"
                value={phone}
                onChange={setPhone}
                onBlur={() => setLeft(true)}
                isRequired
                description="Israeli mobile or landline"
                placeholder="050-123-4567"
                status={left && phoneError ? {type: 'error', message: phoneError} : undefined}
              />
              {ready === false && <Text color="secondary">Phone calls are not connected yet.</Text>}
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

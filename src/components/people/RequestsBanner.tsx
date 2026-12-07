'use client';

// Users & groups shows who is blocked; this banner points at the requests that could unblock them (Dave, 2026-12-07:
// option B's title and actions, option A's supporting text). It counts the same waiting requests as the menu badge,
// and goes away when none are left. Its buttons keep the Banner's own action style (Dave, 2026-12-07).
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {HStack} from '@astryxdesign/core/HStack';
import {Button} from '@astryxdesign/core/Button';
import {openRequests, waitingFor} from '@/lib/data';
import {useUi} from '@/lib/ui';

export function RequestsBanner() {
  const ui = useUi();
  const router = useRouter();
  const [isLater, setLater] = useState(false);
  const waiting = openRequests.filter(r => !ui.decided.includes(r.id));
  if (isLater || !waiting.length) return null;

  const n = waiting.length;
  const oldest = waiting.map(r => r.created_at).sort()[0];
  const plural = n === 1 ? 'request is' : 'requests are';
  const review = () => {
    ui.setTab('review');
    router.push('/requests');
  };
  return (
    <Banner
      status="info"
      title={`${n} budget ${plural} waiting for you`}
      description={`${n} ${n === 1 ? 'request needs' : 'requests need'} your decision. The oldest has waited ${waitingFor(oldest)}.`}
      collapsible={false}
      endContent={
        <HStack gap={2}>
          <Button size="sm" label="Review requests" onClick={review} />
          <Button size="sm" label="Remind me later" onClick={() => setLater(true)} />
        </HStack>
      }
    />
  );
}

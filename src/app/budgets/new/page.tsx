'use client';

import {Suspense, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {useFreshOnReturn} from '@/lib/fresh';
import {useFoldAssistant} from '@/lib/assistant-dock';
import {people} from '@/lib/data';
import {draftFrom, emptyDraft, type Draft} from '@/lib/draft';
import {briefToDraft, closestName, findTarget, targetReason, type BriefInfo, type BriefResult} from '@/lib/brief';
import {BriefStep} from '@/components/editor/BriefStep';
import type {BudgetSuggestion} from '@/lib/suggestions';
import {BudgetEditor} from '@/components/editor/BudgetEditor';
import {EditorSkeleton} from '@/components/editor/EditorSkeleton';

function NewBudget() {
  const params = useSearchParams();
  const {byId} = useBudgets();
  const ui = useUi();
  const from = params.get('from');
  const personId = params.get('person');
  const manual = params.get('mode') === 'manual';

  // Duplicate and "Add override" skip the brief: the admin already said what they want.
  const [seed] = useState<Draft | null>(() => {
    // A draft Pace Assistant prepared comes first.
    if (ui.pendingDraft) return {...emptyDraft(), ...ui.pendingDraft.draft};
    const source = from ? byId.get(from) : undefined;
    if (source) {
      const copy = draftFrom(source);
      return {...emptyDraft(), type: copy.type, limit: copy.limit, hardCap: copy.hardCap, action: copy.action, alerts: copy.alerts};
    }
    if (personId && people.has(personId)) return {...emptyDraft(), target: {kind: 'person', id: personId}};
    return manual ? emptyDraft() : null;
  });
  const {pendingDraft, handDraft} = ui;
  useEffect(() => {
    if (pendingDraft) handDraft(null);
  }, [pendingDraft, handDraft]);
  const [draft, setDraft] = useState<Draft | null>(seed);
  const [view, setView] = useState<'brief' | 'form'>(seed ? 'form' : 'brief');
  const [brief, setBrief] = useState<BriefInfo | undefined>(() => ui.pendingDraft?.brief);
  const [version, setVersion] = useState(0);

  const open = (d: Draft, info?: BriefInfo) => {
    setBrief(info);
    setDraft(d);
    setVersion(v => v + 1);
    setView('form');
  };
  const useResult = (text: string, result: BriefResult) =>
    open({...emptyDraft(), ...briefToDraft(result.draft)}, {
        text,
        source: result.source,
        via: 'brief',
        reasons: {...result.draft.reasons, target: targetReason(result.draft)},
        ...(result.draft.targetName.trim() && !findTarget(result.draft)
          ? {notFound: {written: result.draft.targetName.trim(), closest: closestName(result.draft.targetName)}}
          : {}),
      });
  const useSuggestion = (s: BudgetSuggestion) =>
    open(
      {
        ...emptyDraft(),
        target: s.target,
        type: s.target.kind === 'group' ? s.type : 'Per user',
        limit: s.limit,
        action: s.action,
        alerts: [{percent: s.alertPercent, via: 'Slack DM'}],
      },
      {
        text: s.why,
        source: 'assistant',
        via: 'suggestion',
        reasons: {
          target: s.detail,
          type: 'Each one gets their own amount',
          limit: 'Typical consumption, rounded up',
          action: s.action === 'Block' ? 'Stops spend at the limit' : 'Logs only, never stops anyone',
          alerts: 'The usual alert at 80%',
        },
      },
    );

  // New budget opens with Pace Assistant folded, in AI brief and Manual alike (Dave, 2026-12-01). The admin
  // can still open it with the sparkle. Only a draft the assistant itself handed over keeps it open,
  // since the admin is mid-conversation. Rendered first in both views, so switching views keeps it folded.
  const fold = brief?.via !== 'chat' && <FoldAssistant />;
  if (view === 'brief' || !draft) {
    return (
      <>
      {fold}
      <BriefStep
        initialText={brief?.via === 'suggestion' ? '' : (brief?.text ?? '')}
        onDraft={useResult}
        onSuggestion={useSuggestion}
        onManual={() => {
          // Manual means filling the form by hand: keep any values, drop the brief's note.
          setBrief(undefined);
          if (!draft) setDraft(emptyDraft());
          setView('form');
        }}
      />
      </>
    );
  }
  // After a brief or a suggestion, the AI brief / Manual switch gives way to Edit brief in the note (Dave, 2026-12-01).
  const fromBrief = brief && brief.via !== 'chat';
  return (
    <>
      {fold}
      <BudgetEditor
        key={version}
        mode="new"
        initial={draft}
        brief={brief}
        onEditBrief={brief ? () => setView('brief') : undefined}
        onBrief={fromBrief ? undefined : () => setView('brief')}
      />
    </>
  );
}

function FoldAssistant() {
  useFoldAssistant();
  return null;
}

function Keyed() {
  // A new key remounts the form when the assistant hands over another draft,
  // and each time the admin comes back to this page, so it always opens on the brief.
  // The mode is in the key too, so a link to the other mode (the walkthrough's chips) swaps the page.
  const params = useSearchParams();
  const k = params.get('k') ?? 'form';
  const mode = params.get('mode') ?? 'brief';
  const visit = useFreshOnReturn();
  return <NewBudget key={`${k}:${mode}:${visit}`} />;
}

export default function NewBudgetPage() {
  return (
    <Suspense fallback={<EditorSkeleton label="Opening the new budget form" />}>
      <Keyed />
    </Suspense>
  );
}

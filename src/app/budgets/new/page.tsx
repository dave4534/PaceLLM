'use client';

import {Suspense, useEffect, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {useFreshOnReturn} from '@/lib/fresh';
import {people} from '@/lib/data';
import {draftFrom, emptyDraft, type Draft} from '@/lib/draft';
import {briefToDraft, type BriefInfo, type BriefResult} from '@/lib/brief';
import {BriefStep} from '@/components/editor/BriefStep';
import {BudgetEditor} from '@/components/editor/BudgetEditor';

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
  const [brief, setBrief] = useState<BriefInfo | undefined>(() => ui.pendingDraft?.brief);
  const [version, setVersion] = useState(0);

  const useResult = (text: string, result: BriefResult) => {
    setBrief({text, source: result.source, via: 'brief', reasons: result.draft.reasons});
    setDraft({...emptyDraft(), ...briefToDraft(result.draft)});
    setVersion(v => v + 1);
  };

  if (!draft) {
    return <BriefStep initialText={brief?.text ?? ''} onDraft={useResult} onManual={() => setDraft(emptyDraft())} />;
  }
  return (
    <BudgetEditor
      key={version}
      mode="new"
      initial={draft}
      brief={brief}
      onEditBrief={brief ? () => setDraft(null) : undefined}
    />
  );
}

function Keyed() {
  // A new key remounts the form when the assistant hands over another draft,
  // and each time the admin comes back to this page, so it always opens on the brief.
  const k = useSearchParams().get('k') ?? 'form';
  const visit = useFreshOnReturn();
  return <NewBudget key={`${k}:${visit}`} />;
}

export default function NewBudgetPage() {
  return (
    <Suspense>
      <Keyed />
    </Suspense>
  );
}

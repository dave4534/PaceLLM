'use client';

import {Suspense, useState} from 'react';
import {useSearchParams} from 'next/navigation';
import {useBudgets} from '@/lib/store';
import {people} from '@/lib/data';
import {draftFrom, emptyDraft, type Draft} from '@/lib/draft';
import {findTarget, type BriefResult} from '@/lib/brief';
import {BriefStep} from '@/components/editor/BriefStep';
import {BudgetEditor, type BriefInfo} from '@/components/editor/BudgetEditor';

function NewBudget() {
  const params = useSearchParams();
  const {byId} = useBudgets();
  const from = params.get('from');
  const personId = params.get('person');
  const manual = params.get('mode') === 'manual';

  // Duplicate and "Add override" skip the brief: the admin already said what they want.
  const [seed] = useState<Draft | null>(() => {
    const source = from ? byId.get(from) : undefined;
    if (source) {
      const copy = draftFrom(source);
      return {...emptyDraft(), type: copy.type, limit: copy.limit, hardCap: copy.hardCap, action: copy.action, alerts: copy.alerts};
    }
    if (personId && people.has(personId)) return {...emptyDraft(), target: {kind: 'person', id: personId}};
    return manual ? emptyDraft() : null;
  });
  const [draft, setDraft] = useState<Draft | null>(seed);
  const [brief, setBrief] = useState<BriefInfo | undefined>();
  const [version, setVersion] = useState(0);

  const useResult = (text: string, result: BriefResult) => {
    const d = result.draft;
    const target = findTarget(d);
    setBrief({text, source: result.source, reasons: d.reasons});
    setDraft({
      ...emptyDraft(),
      target,
      type: target?.kind === 'person' ? 'Per user' : d.type === 'shared' ? 'Shared' : 'Per user',
      limit: d.limitUsd && d.limitUsd > 0 ? Math.round(d.limitUsd) : null,
      hardCap: d.hardCap && d.type === 'per_user' && target?.kind === 'group',
      action: d.action === 'monitor' ? 'Monitor' : 'Block',
      alerts: [...new Set(d.alertPercents.map(Math.round).filter(n => n > 0 && n < 100))].map(percent => ({percent, via: 'Slack DM' as const})),
    });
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

export default function NewBudgetPage() {
  return (
    <Suspense>
      <NewBudget />
    </Suspense>
  );
}

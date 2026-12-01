'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {ChatComposer, ChatDictationButton, useChatDictation} from '@astryxdesign/core/Chat';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {readBrief, type BriefResult} from '@/lib/brief';
import {budgetSuggestions, type BudgetSuggestion} from '@/lib/suggestions';
import {useBudgets} from '@/lib/store';
import {BudgetSuggestionCard} from './BudgetSuggestionCard';

export type NewBudgetMode = 'brief' | 'manual';

// The switch between writing a brief and filling the form by hand. Sits between the title and Cancel,
// on the brief and on the form, so the admin can move either way.
export function ModeSwitch({value, onChange}: {value: NewBudgetMode; onChange: (m: NewBudgetMode) => void}) {
  return (
    <SegmentedControl label="How to set it up" size="sm" value={value} onChange={v => onChange(v as NewBudgetMode)}>
      <SegmentedControlItem value="brief" label="AI brief" />
      <SegmentedControlItem value="manual" label="Manual" />
    </SegmentedControl>
  );
}

export function BriefStep({
  initialText,
  onDraft,
  onManual,
  onSuggestion,
}: {
  initialText: string;
  onDraft: (text: string, result: BriefResult) => void;
  onManual: () => void;
  onSuggestion: (s: BudgetSuggestion) => void;
}) {
  const router = useRouter();
  const {budgets} = useBudgets();
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const dictation = useChatDictation({onResult: t => setText(v => (v ? `${v} ${t}` : t))});
  const suggestions = budgetSuggestions(budgets);

  const generate = async (value: string) => {
    const brief = value.trim();
    if (!brief || busy) return;
    dictation.stop();
    setBusy(true);
    const result = await readBrief(brief);
    setBusy(false);
    onDraft(brief, result);
  };

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={3}>
            <Breadcrumbs>
              <BreadcrumbItem href="/budgets">Budgets</BreadcrumbItem>
              <BreadcrumbItem isCurrent>New budget</BreadcrumbItem>
            </Breadcrumbs>
            <Grid columns={{minWidth: 200}} gap={4}>
              <Heading level={1}>New budget</Heading>
              <HStack hAlign="center">
                <ModeSwitch value="brief" onChange={m => m === 'manual' && onManual()} />
              </HStack>
              <HStack hAlign="end">
                <Button label="Cancel" onClick={() => router.push('/budgets')} />
              </HStack>
            </Grid>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={10} hAlign="center" paddingBlockStart={8} paddingBlockEnd={6}>
            <VStack gap={5} hAlign="center" width="100%" maxWidth={720}>
              <VStack gap={2} hAlign="center">
                <Heading level={2} type="display-2">
                  What budget do you need?
                </Heading>
                <Text color="secondary">Describe it in your own words. Pace Assistant fills in the form, and you check every field.</Text>
              </VStack>
              <VStack width="100%">
                <ChatComposer
                  value={text}
                  onChange={setText}
                  onSubmit={generate}
                  isDisabled={busy}
                  density="spacious"
                  placeholder={
                    busy
                      ? 'Drafting the budget'
                      : dictation.isListening
                        ? 'Listening'
                        : 'Who is it for, how much a month, and what happens at the limit?'
                  }
                  sendActions={<ChatDictationButton dictation={dictation} size="sm" />}
                />
              </VStack>
            </VStack>

            {suggestions.length > 0 && (
              <VStack gap={4} width="100%" maxWidth={1200}>
                <VStack gap={0.5}>
                  <Heading level={2}>Need inspiration?</Heading>
                  <Text color="secondary">Suggested from recent activity: new groups, new hires and new agents.</Text>
                </VStack>
                <Grid columns={{minWidth: 240}} gap={6}>
                  {suggestions.map(s => (
                    <BudgetSuggestionCard key={s.id} suggestion={s} onUse={onSuggestion} />
                  ))}
                </Grid>
              </VStack>
            )}
          </VStack>
        </LayoutContent>
      }
    />
  );
}

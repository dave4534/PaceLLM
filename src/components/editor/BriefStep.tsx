'use client';

import {useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Button} from '@astryxdesign/core/Button';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {ChatComposer, ChatDictationButton, ChatSendButton, useChatDictation} from '@astryxdesign/core/Chat';
import {Spinner} from '@astryxdesign/core/Spinner';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {readBrief, type BriefResult} from '@/lib/brief';
import {budgetSuggestions, type BudgetSuggestion} from '@/lib/suggestions';
import {useBudgets} from '@/lib/store';
import {BudgetSuggestionCard} from './BudgetSuggestionCard';
import {useFoldAssistant} from '@/lib/assistant-dock';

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
  // The brief has its own AI, so Pace Assistant folds away while it is on screen (Dave, 2026-12-01).
  useFoldAssistant();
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
    // The composer empties itself on send; keep the brief on screen while it is drafted.
    setTimeout(() => setText(brief), 0);
    setBusy(true);
    const result = await readBrief(brief);
    setBusy(false);
    onDraft(brief, result);
  };

  // Pinned only when the screen is tall enough to keep the brief box clear above them (760 px or more).
  const [isTall, setTall] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia('(min-height: 760px)');
    const on = () => setTall(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  const suggestionBlock = (
            <VStack hAlign="center" width="100%" padding={isTall ? 6 : 0} paddingBlockStart={0}>
              <VStack gap={4} width="100%" maxWidth={1200}>
                <VStack gap={0.5}>
                  <Heading level={2}>Suggested budgets</Heading>
                  <Text color="secondary">Based on recent activity</Text>
                </VStack>
                <Grid columns={{minWidth: 200, max: 4}} gap={6}>
                  {suggestions.map(s => (
                    <BudgetSuggestionCard key={s.id} suggestion={s} onUse={onSuggestion} />
                  ))}
                </Grid>
              </VStack>
            </VStack>
  );

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={3}>
            <Breadcrumbs>
              <BreadcrumbItem href="/budgets">Budgets</BreadcrumbItem>
              <BreadcrumbItem isCurrent>New budget</BreadcrumbItem>
            </Breadcrumbs>
            <Grid columns={{minWidth: 200, max: 3}} gap={4}>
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
          {/* The brief sits centred between the AI brief toggle and Suggested budgets (Dave, 2026-12-08). */}
          <VStack gap={10} hAlign="center" vAlign={isTall ? 'center' : 'start'} minHeight="100%" paddingBlockStart={isTall ? 0 : 8} paddingBlockEnd={isTall ? 0 : 6}>
            <VStack gap={5} hAlign="center" width="100%" maxWidth={720}>
              <VStack gap={2} hAlign="center">
                <Heading level={2} type="display-2">
                  Describe your budget
                </Heading>
                <Text color="secondary">Describe it in your own words. Pace Assistant fills in the form, and you check every field.</Text>
              </VStack>
              <VStack width="100%">
                <ChatComposer
                  elevation="none"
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
                  // While Pace Assistant drafts, the send arrow turns into a spinner so it's clear work is under way.
                  sendButton={busy ? <ChatSendButton isDisabled sendIcon={<Spinner size="sm" aria-label="Drafting the budget" />} /> : undefined}
                />
              </VStack>
            </VStack>

            {/* On a short screen there isn't room to pin them, so they sit under the brief and scroll with it. */}
            {suggestions.length > 0 && !isTall && suggestionBlock}
          </VStack>
        </LayoutContent>
      }
      // Suggested budgets stay put, 24 px from the bottom of the screen, while the brief above scrolls (Dave, 2026-12-07).
      footer={
        suggestions.length > 0 && isTall ? (
          <LayoutFooter padding={0} label="Suggested budgets">
            {suggestionBlock}
          </LayoutFooter>
        ) : undefined
      }
    />
  );
}

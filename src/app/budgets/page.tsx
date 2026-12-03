'use client';

import {useRef, useState, useSyncExternalStore} from 'react';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Badge} from '@astryxdesign/core/Badge';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {useRouter} from 'next/navigation';
import {agentActions, openRequests, type BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {useUi, type Tab as BudgetTab} from '@/lib/ui';
import {DeleteBudgetDialog} from '@/components/budgets/DeleteBudgetDialog';
import {DetailPanels} from '@/components/budgets/DetailPanels';
import {CheatSheetIcon, PlusIcon} from '@/components/icons';
import {CheatSheet} from '@/components/budgets/CheatSheet';
import {SuggestedActions} from '@/components/budgets/SuggestedActions';
import {AgentRulesDialogHost} from '@/components/budgets/AgentRules';
import {useAgentRules} from '@/lib/agent-rules';
import {HeaderSearch} from '@/components/budgets/HeaderSearch';
import {ActiveTab} from '@/components/budgets/ActiveTab';
import {NeedsReviewTab} from '@/components/budgets/NeedsReviewTab';
import {ResolvedTab} from '@/components/budgets/ResolvedTab';

export default function BudgetsPage() {
  const router = useRouter();
  const {budgets} = useBudgets();
  const {openDialog} = useAgentRules();
  const ui = useUi();
  const {tab, decided} = ui;
  const [doomed, setDoomed] = useState<BudgetRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const askDelete = (b: BudgetRow) => {
    setDoomed(b);
    setDeleteOpen(true);
  };

  const scroller = useRef<HTMLDivElement>(null);
  // Suggested actions: white cards with no container around them (Dave picked it, 2026-12-01).
  // The earlier look, gray cards in one white card, still shows at /budgets?suggestions=card.
  const suggestionLook = useSyncExternalStore(
    () => () => {},
    () => (new URLSearchParams(window.location.search).get('suggestions') === 'card' ? 'card' : 'white'),
    () => 'white' as const,
  );

  const review = openRequests.filter(r => !decided.includes(r.id));
  const openBudget = (b: BudgetRow) => ui.openBudget(b.id);
  const openPerson = ui.openPerson;

  return (
    <VStack height="100%" style={{position: 'relative'}}>
      <Layout
        header={
          <LayoutHeader padding={6} paddingBlockEnd={4}>
            <HStack hAlign="between" vAlign="start" gap={4}>
              <VStack gap={1}>
                <Heading level={1}>Budgets</Heading>
                <Text color="secondary">All budgets reset Dec 1 · Amounts in USD</Text>
              </VStack>
              <HStack gap={2} vAlign="center">
                <HeaderSearch />
                {/* The cheat sheet: a glossary of terms and how to read a person's limits (Dave, 2026-12-01). */}
                <Button
                  label="Cheat sheet"
                  icon={<Icon icon={CheatSheetIcon} />}
                  tooltip="Budget terms and how limits combine"
                  onClick={() => ui.setCheatSheet('glossary')}
                />
                <Button
                  variant="primary"
                  label="Add budget"
                  icon={<Icon icon={PlusIcon} />}
                  onClick={() => router.push('/budgets/new')}
                />
              </HStack>
            </HStack>
          </LayoutHeader>
        }
        content={
          // The whole page scrolls under the top bar. Suggested actions scroll with it, unchanged (Dave, 2026-12-01).
          <LayoutContent padding={6} ref={scroller}>
            <VStack gap={5}>
              {tab === 'active' && <SuggestedActions onOpen={openBudget} onRules={openDialog} look={suggestionLook} />}
              <Card>
                <VStack gap={4}>
                  {/* The tabs stay at the top while the page scrolls (Dave, 2026-12-03), on a white band with the card's
                      24 px above them, so they look the same stuck as at rest (globals.css .pace-sticky-tabs). */}
                  <VStack className="pace-sticky-tabs">
                  <TabList value={tab} onChange={v => ui.setTab(v as BudgetTab)} hasDivider>
                    <Tab value="active" label={`Active (${budgets.length})`} />
                    <Tab
                      value="review"
                      label="Needs review"
                      endContent={review.length > 0 ? <Badge label={review.length} /> : undefined}
                    />
                    <Tab value="resolved" label={`Resolved by agent (${agentActions.length})`} />
                  </TabList>
                  </VStack>
                  {tab === 'active' && <ActiveTab onOpenBudget={openBudget} onOpenPerson={openPerson} onDelete={askDelete} />}
                  {tab === 'review' && (
                    <NeedsReviewTab
                      items={review}
                      onDecide={ui.decide}
                      onOpenPerson={openPerson}
                    />
                  )}
                  {tab === 'resolved' && <ResolvedTab onOpenPerson={openPerson} />}
                </VStack>
              </Card>
            </VStack>
          </LayoutContent>
        }
      />
      {/* A budget's or a person's details: a side panel over the list, 60% of this pane, the rest dimmed. */}
      <DetailPanels />
      <AgentRulesDialogHost />
      <CheatSheet />
      <DeleteBudgetDialog budget={doomed} isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} onDeleted={ui.closePanels} />
    </VStack>
  );
}

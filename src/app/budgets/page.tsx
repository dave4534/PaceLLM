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
import {useRouter} from 'next/navigation';
import {type BudgetRow} from '@/lib/data';
import {useBudgets} from '@/lib/store';
import {useUi} from '@/lib/ui';
import {DeleteBudgetDialog} from '@/components/budgets/DeleteBudgetDialog';
import {DetailPanels} from '@/components/budgets/DetailPanels';
import {CheatSheetIcon, PlusIcon} from '@/components/icons';
import {CheatSheet} from '@/components/budgets/CheatSheet';
import {SuggestedActions} from '@/components/budgets/SuggestedActions';
import {AgentRulesDialogHost} from '@/components/budgets/AgentRules';
import {useAgentRules} from '@/lib/agent-rules';
import {HeaderSearch} from '@/components/budgets/HeaderSearch';
import {ActiveTab} from '@/components/budgets/ActiveTab';

export default function BudgetsPage() {
  const router = useRouter();
  const {budgets} = useBudgets();
  const {openDialog} = useAgentRules();
  const ui = useUi();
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
                <Text color="secondary">{budgets.length} budgets · All reset Dec 1 · Amounts in USD</Text>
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
              <SuggestedActions onOpen={openBudget} onRules={openDialog} look={suggestionLook} />
              {/* Only budgets live here. Requests moved to their own page (Dave, 2026-12-06, from Eyal K's feedback),
                  so the list needs no tabs. */}
              <Card>
                <ActiveTab onOpenBudget={openBudget} onOpenPerson={openPerson} onDelete={askDelete} />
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

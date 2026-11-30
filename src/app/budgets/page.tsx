'use client';

import {useState} from 'react';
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
import {PlusIcon} from '@/components/icons';
import {SuggestedActions} from '@/components/budgets/SuggestedActions';
import {ActiveTab} from '@/components/budgets/ActiveTab';
import {NeedsReviewTab} from '@/components/budgets/NeedsReviewTab';
import {ResolvedTab} from '@/components/budgets/ResolvedTab';
import {BudgetDetail} from '@/components/budgets/BudgetDetail';
import {PersonDetail} from '@/components/budgets/PersonDetail';

export default function BudgetsPage() {
  const router = useRouter();
  const {budgets, byId} = useBudgets();
  const ui = useUi();
  const {tab, decided} = ui;
  const [doomed, setDoomed] = useState<BudgetRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const askDelete = (b: BudgetRow) => {
    setDoomed(b);
    setDeleteOpen(true);
  };

  const review = openRequests.filter(r => !decided.includes(r.id));
  const openBudget = (b: BudgetRow) => ui.openBudget(b.id);
  const openPerson = ui.openPerson;
  // Keep the last item mounted while its panel slides out.
  const budget = ui.budgetId ? (byId.get(ui.budgetId) ?? null) : null;

  const dialogs = (
    <DeleteBudgetDialog budget={doomed} isOpen={deleteOpen} onClose={() => setDeleteOpen(false)} onDeleted={ui.closePanels} />
  );

  // Details open in place of the list, so Pace Assistant stays in view beside them.
  if (ui.personOpen && ui.personId) {
    return (
      <>
        <PersonDetail personId={ui.personId} isOpen onClose={ui.closePanels} />
        {dialogs}
      </>
    );
  }
  if (ui.budgetOpen && budget) {
    return (
      <>
        <BudgetDetail budget={budget} isOpen onClose={ui.closePanels} onOpenPerson={openPerson} onDelete={askDelete} />
        {dialogs}
      </>
    );
  }

  return (
    <>
      <Layout
        header={
          <LayoutHeader padding={6} paddingBlockEnd={4}>
            <HStack hAlign="between" vAlign="start" gap={4}>
              <VStack gap={1}>
                <Heading level={1}>Budgets</Heading>
                <Text color="secondary">All budgets reset Dec 1 · Amounts in USD</Text>
              </VStack>
              <Button
                variant="primary"
                label="Add budget"
                icon={<Icon icon={PlusIcon} />}
                onClick={() => router.push('/budgets/new')}
              />
            </HStack>
          </LayoutHeader>
        }
        content={
          // The tabs stay put and only what sits under their line scrolls. The tab card fills the space
          // left under Suggested actions, but never gets shorter than 480 px: on a short window the page scrolls too.
          <LayoutContent padding={6}>
            <VStack gap={5} height="100%">
              {tab === 'active' && <SuggestedActions onOpen={openBudget} />}
              <VStack style={{flex: 1, minHeight: 480}}>
              <Card height="100%" padding={0}>
                <VStack height="100%">
                  <VStack paddingInline={4} paddingBlockStart={2}>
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
                  <VStack isScrollable padding={4} style={{flex: 1, minHeight: 0}}>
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
                </VStack>
              </Card>
              </VStack>
            </VStack>
          </LayoutContent>
        }
      />
      {dialogs}
    </>
  );
}

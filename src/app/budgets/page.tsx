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
import {DeleteBudgetDialog} from '@/components/budgets/DeleteBudgetDialog';
import {PlusIcon} from '@/components/icons';
import {SuggestedActions} from '@/components/budgets/SuggestedActions';
import {ActiveTab} from '@/components/budgets/ActiveTab';
import {NeedsReviewTab} from '@/components/budgets/NeedsReviewTab';
import {ResolvedTab} from '@/components/budgets/ResolvedTab';
import {BudgetDrawer} from '@/components/budgets/BudgetDrawer';
import {PersonDrawer} from '@/components/budgets/PersonDrawer';

export default function BudgetsPage() {
  const router = useRouter();
  const {budgets, byId} = useBudgets();
  const [tab, setTab] = useState('active');
  const [decided, setDecided] = useState<string[]>([]);
  // Keep the last item mounted while its panel slides out.
  const [budget, setBudget] = useState<BudgetRow | null>(null);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [person, setPerson] = useState<string | null>(null);
  const [personOpen, setPersonOpen] = useState(false);
  const [doomed, setDoomed] = useState<BudgetRow | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const askDelete = (b: BudgetRow) => {
    setDoomed(b);
    setDeleteOpen(true);
  };

  const review = openRequests.filter(r => !decided.includes(r.id));
  const openBudget = (b: BudgetRow) => {
    setPersonOpen(false);
    setBudget(b);
    setBudgetOpen(true);
  };
  const openPerson = (id: string) => {
    setBudgetOpen(false);
    setPerson(id);
    setPersonOpen(true);
  };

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
          <LayoutContent padding={6}>
            <VStack gap={5}>
              {tab === 'active' && <SuggestedActions onOpen={openBudget} />}
              <Card>
                <VStack gap={4}>
                  <TabList value={tab} onChange={setTab} hasDivider>
                    <Tab value="active" label={`Active (${budgets.length})`} />
                    <Tab
                      value="review"
                      label="Needs review"
                      endContent={review.length > 0 ? <Badge label={review.length} /> : undefined}
                    />
                    <Tab value="resolved" label={`Resolved by agent (${agentActions.length})`} />
                  </TabList>
                  {tab === 'active' && <ActiveTab onOpenBudget={openBudget} onOpenPerson={openPerson} onDelete={askDelete} />}
                  {tab === 'review' && (
                    <NeedsReviewTab
                      items={review}
                      onDecide={id => setDecided(d => [...d, id])}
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
      <BudgetDrawer
        budget={budget ? (byId.get(budget.id) ?? budget) : null}
        isOpen={budgetOpen}
        onClose={() => setBudgetOpen(false)}
        onOpenPerson={openPerson}
        onDelete={askDelete}
      />
      <DeleteBudgetDialog
        budget={doomed}
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => setBudgetOpen(false)}
      />
      <PersonDrawer personId={person} isOpen={personOpen} onClose={() => setPersonOpen(false)} />
    </>
  );
}

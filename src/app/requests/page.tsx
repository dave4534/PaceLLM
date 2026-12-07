'use client';

import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {agentActions, openRequests} from '@/lib/data';
import {useUi, type Tab as RequestsTab} from '@/lib/ui';
import {DetailPanels} from '@/components/budgets/DetailPanels';
import {AgentRulesDialogHost} from '@/components/budgets/AgentRules';
import {NeedsReviewTab, RequestActions} from '@/components/budgets/NeedsReviewTab';
import {DecidedTab} from '@/components/budgets/DecidedTab';

// Requests (Dave, 2026-12-06, from Eyal K's feedback): a request is a question waiting for an answer, not a budget,
// so it has its own page. Needs review holds what waits for Alex; Decided is the record of every answer,
// Alex's and the budget agent's.
export default function RequestsPage() {
  const ui = useUi();
  const {tab, decided, decisions} = ui;
  const review = openRequests.filter(r => !decided.includes(r.id));
  const decidedCount = decisions.filter(d => d.outcome !== 'Snoozed').length;

  return (
    <VStack height="100%" style={{position: 'relative'}}>
      <Layout
        header={
          <LayoutHeader padding={6} paddingBlockEnd={4}>
            <HStack hAlign="between" vAlign="start" gap={3}>
              <VStack gap={1}>
                <Heading level={1}>Requests</Heading>
                <Text color="secondary">Budget requests the agent couldn’t decide alone · Amounts in USD</Text>
              </VStack>
              <RequestActions count={review.length} />
            </HStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={6}>
            <Card>
              <VStack gap={4}>
                <VStack className="pace-sticky-tabs">
                  <TabList value={tab} onChange={v => ui.setTab(v as RequestsTab)} hasDivider>
                    <Tab
                      value="review"
                      label="Needs review"
                      endContent={review.length > 0 ? <Badge label={review.length} /> : undefined}
                    />
                    <Tab value="decided" label={`Decided (${agentActions.length + decidedCount})`} />
                  </TabList>
                </VStack>
                {tab === 'review' && <NeedsReviewTab items={review} onDecide={ui.decide} onOpenPerson={ui.openPerson} />}
                {tab === 'decided' && <DecidedTab onOpenPerson={ui.openPerson} />}
              </VStack>
            </Card>
          </LayoutContent>
        }
      />
      <DetailPanels />
      <AgentRulesDialogHost />
    </VStack>
  );
}


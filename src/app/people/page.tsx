'use client';

import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {liveGroups} from '@/lib/data';
import {useUi, type PeopleTab} from '@/lib/ui';
import {DetailPanels} from '@/components/budgets/DetailPanels';
import {UsersTab, useUserRows} from '@/components/people/UsersTab';
import {GroupsTab} from '@/components/people/GroupsTab';
import {RequestsBanner} from '@/components/people/RequestsBanner';

// Users & groups (Dave, 2026-12-06, from Eyal K's feedback): Budgets shows the rules; this page shows the same
// budgets from the other side, per person and per group, so the admin sees who really has what.
export default function PeoplePage() {
  const ui = useUi();
  const users = useUserRows();
  const tab = ui.peopleTab;

  return (
    <VStack height="100%" style={{position: 'relative'}}>
      <Layout
        header={
          <LayoutHeader padding={6} paddingBlockEnd={4}>
            <VStack gap={1}>
              <Heading level={1}>Users & groups</Heading>
              <Text color="secondary">Who has which budget, after every rule</Text>
            </VStack>
          </LayoutHeader>
        }
        content={
          <LayoutContent padding={6}>
            <VStack gap={6}>
              <RequestsBanner />
              <Card>
                <VStack gap={4}>
                  <VStack className="pace-sticky-tabs">
                    <TabList value={tab} onChange={v => ui.setPeopleTab(v as PeopleTab)} hasDivider>
                      <Tab value="users" label={`Users (${users.length.toLocaleString('en-US')})`} />
                      <Tab value="groups" label={`Groups (${liveGroups.length})`} />
                    </TabList>
                  </VStack>
                  {tab === 'users' ? <UsersTab all={users} /> : <GroupsTab />}
                </VStack>
              </Card>
            </VStack>
          </LayoutContent>
        }
      />
      <DetailPanels />
    </VStack>
  );
}

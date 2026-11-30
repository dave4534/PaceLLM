import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {EmptyState} from '@astryxdesign/core/EmptyState';

export default function OverviewPage() {
  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={1}>
            <Heading level={1}>Overview</Heading>
            <Text color="secondary">November · day 30 of 30</Text>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <EmptyState
            title="Overview is next"
            description="Spend, forecast and blocked people will show here."
          />
        </LayoutContent>
      }
    />
  );
}

'use client';

import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {TabList, Tab} from '@astryxdesign/core/TabList';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {groups, people} from '@/lib/data';
import {BudgetsIcon, PlusIcon, SparkleIcon} from '@/components/icons';

// The same org before any budget exists (data/new_org.json describes it).
const steps = [
  {
    step: 'Step 1',
    title: 'Create your first budget',
    body: 'Describe what you need in a sentence, or set it up yourself. You review every field before saving.',
    primary: 'Describe it',
    secondary: 'Set up manually',
    ai: true,
  },
  {
    step: 'Step 2',
    title: 'Connect Slack',
    body: 'People get alerts and ask for more budget in Slack. Every decision is recorded here.',
    primary: 'Connect Slack',
    secondary: 'Use email',
    ai: false,
  },
  {
    step: 'Step 3',
    title: 'Set up your budget agent',
    body: 'Choose what the agent may decide alone, such as small requests a manager approved.',
    primary: 'Set up agent',
    secondary: 'Later',
    ai: false,
  },
];

export default function EmptyBudgetsPage() {
  const toast = useToast();
  const soon = () => toast({body: 'The new budget screens come next.'});

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <HStack hAlign="between" vAlign="start" gap={4}>
            <VStack gap={1}>
              <Heading level={1}>Budgets</Heading>
              <Text color="secondary">
                No budgets yet · {people.size.toLocaleString('en-US')} people and {groups.size} groups synced
              </Text>
            </VStack>
            <Button variant="primary" label="Add budget" icon={<Icon icon={PlusIcon} />} onClick={soon} />
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={5}>
            <VStack gap={3}>
              <Heading level={2}>Get started</Heading>
              <Grid columns={{minWidth: 240}} gap={3}>
                {steps.map((s, i) => (
                  <Card key={s.step}>
                    <VStack gap={3} height="100%" vAlign="between">
                      <VStack gap={2}>
                        <Text type="label" color="secondary">
                          {s.step}
                        </Text>
                        <HStack gap={2} vAlign="center">
                          {s.ai && <Icon icon={SparkleIcon} color="accent" />}
                          <Heading level={3}>{s.title}</Heading>
                        </HStack>
                        <Text color="secondary">{s.body}</Text>
                      </VStack>
                      <HStack gap={2} wrap="wrap">
                        <Button variant={i === 0 ? 'primary' : 'secondary'} label={s.primary} onClick={soon} />
                        <Button variant={i === 0 ? 'secondary' : 'ghost'} label={s.secondary} onClick={soon} />
                      </HStack>
                    </VStack>
                  </Card>
                ))}
              </Grid>
            </VStack>
            <Card>
              <VStack gap={4}>
                <TabList value="active" onChange={() => {}} hasDivider>
                  <Tab value="active" label="Active (0)" />
                  <Tab value="review" label="Needs review (0)" />
                  <Tab value="resolved" label="Resolved by agent (0)" />
                </TabList>
                <EmptyState
                  icon={<Icon icon={BudgetsIcon} size="lg" color="secondary" />}
                  title="No budgets yet"
                  description="Give everyone a monthly baseline, then give groups their own limits. Until then, usage has no limit."
                  actions={<Button variant="primary" label="Add budget" onClick={soon} />}
                />
              </VStack>
            </Card>
          </VStack>
        </LayoutContent>
      }
    />
  );
}

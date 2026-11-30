'use client';

// What a person sees inside an AI tool when a budget stops them (wireframe T).
// The gateway returns the same words with the error, so every tool can show them.
import {use} from 'react';
import {useRouter} from 'next/navigation';
import {ChatMessage, ChatMessageBubble, ChatMessageList} from '@astryxdesign/core/Chat';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Banner} from '@astryxdesign/core/Banner';
import {Divider} from '@astryxdesign/core/Divider';
import {Selector} from '@astryxdesign/core/Selector';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useToast} from '@astryxdesign/core/Toast';
import {firstName, people, personName} from '@/lib/data';
import {viewPerson} from '@/lib/engine';
import {poss, usd} from '@/lib/format';
import {useBudgets} from '@/lib/store';
import {Consumed} from '@/components/budgets/parts';

// People who show the different cases: a shared budget, their own budget, both, Monitor, and not blocked.
const demo = ['p_maya', 'p_daniel', 'p_alex', 'p_sofia', 'p_tamar', 'p_noa'];

export default function BlockedPage({params}: {params: Promise<{person: string}>}) {
  const {person: id} = use(params);
  const router = useRouter();
  const toast = useToast();
  const {budgets} = useBudgets();
  const who = people.get(id);

  if (!who || who.status === 'deactivated') {
    return (
      <Layout
        content={
          <LayoutContent padding={6}>
            <EmptyState title="No such person" description="Pick someone from the Budgets page to see what they see." actions={<Button variant="primary" label="Back to Budgets" href="/budgets" />} />
          </LayoutContent>
        }
      />
    );
  }

  const v = viewPerson(id, budgets);
  const own = v.budget;
  const left = own ? Math.max(own.limitUsd - v.consumedUsd, 0) : 0;
  const shared = v.blocking.filter(b => b.type === 'Shared');
  const ownBlocks = own ? v.blocking.some(b => b.id === own.id) : false;
  const blocked = v.blocking.length > 0;
  const first = shared[0];

  // Language guidelines, decision 10: what happened, which budget, when it ends, the next step.
  const title = !blocked
    ? ''
    : ownBlocks && !first
      ? "Request blocked: you've reached your monthly AI budget"
      : ownBlocks && first
        ? `Request blocked: you've reached your monthly AI budget and ${poss(first.appliesTo)} shared AI budget`
        : `Request blocked: you've reached ${poss(first.appliesTo)} shared AI budget`;

  const body = !blocked || !own
    ? ''
    : ownBlocks && !first
      ? `You've consumed your ${usd(own.limitUsd)} for November. Access resumes Dec 1.`
      : ownBlocks && first
        ? `You've consumed your ${usd(own.limitUsd)} for November, and ${first.appliesTo} has consumed its ${usd(first.limitUsd)}. Access resumes Dec 1.`
        : `${first.appliesTo} has consumed its ${usd(first.limitUsd)} for November. Access resumes Dec 1. Your own budget still has ${usd(left)} left, but shared budgets count too.`;

  return (
    <Layout
      header={
        <LayoutHeader padding={4} hasDivider>
          <HStack hAlign="between" vAlign="center" gap={4} wrap="wrap">
            <VStack gap={0}>
              <Heading level={1}>An AI tool</Heading>
              <Text type="supporting" color="secondary">
                Any chatbot, copilot or agent that runs through the PaceLLM gateway
              </Text>
            </VStack>
            <HStack gap={2} vAlign="center" wrap="wrap">
              <Selector
                label="Seen by"
                isLabelHidden
                variant="secondary"
                value={id}
                options={[...new Set([id, ...demo])].map(p => ({value: p, label: `Seen by ${personName(p)}`}))}
                onChange={p => p && router.push(`/blocked/${p}`)}
              />
              <Button label="Back to PaceLLM" href="/budgets" />
            </HStack>
          </HStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <HStack hAlign="center">
          <VStack gap={4} maxWidth={760} width="100%">
            <ChatMessageList align="top">
              <ChatMessage sender="user">
                <ChatMessageBubble>Write release notes for 4.2 from the merged PRs.</ChatMessageBubble>
              </ChatMessage>
            </ChatMessageList>

            {blocked && own ? (
              <Banner status="error" title={title} collapsible={false}>
                <VStack gap={3}>
                  <Text>{body}</Text>
                  <Text>Need more? Use &ldquo;Ask for more&rdquo; in your Slack message from PaceLLM, or ask your admin.</Text>
                  <HStack gap={2} wrap="wrap">
                    <Button
                      size="sm"
                      label="Ask for more"
                      onClick={() => toast({body: `Request sent. Your admin will see it under Needs review.`})}
                    />
                  </HStack>
                  <Divider />
                  <Text type="supporting" color="secondary">
                    {v.blocking.length === 1 ? 'Budget' : 'Budgets'}: {v.blocking.map(b => b.name).join(' and ')} · Block · Set by your admin
                  </Text>
                </VStack>
              </Banner>
            ) : own ? (
              <Card>
                <VStack gap={3}>
                  <Text>Here are the release notes for 4.2, grouped by area…</Text>
                  <Divider />
                  <Consumed
                    name="Your monthly budget"
                    percent={v.consumedPercent}
                    status={v.status}
                    caption={`Your monthly budget: ${usd(own.limitUsd)} · ${v.consumedPercent}% consumed · Resets Dec 1`}
                  />
                  {v.status === 'Exceeded' && (
                    <Text type="supporting" color="secondary">
                      You&apos;re past your budget. Requests continue, and your admin is notified.
                    </Text>
                  )}
                </VStack>
              </Card>
            ) : null}

            <Card variant="muted" padding={3}>
              <Text type="supporting" color="secondary">
                {blocked
                  ? `The gateway returns the same text with the error, so every tool can show it. It names the budget that stopped ${firstName(id)}, when access resumes, and where to ask.`
                  : `${firstName(id)} is not blocked, so the request goes through. People only ever see their own budget, never the word "effective".`}
              </Text>
            </Card>
          </VStack>
          </HStack>
        </LayoutContent>
      }
    />
  );
}

'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {Token} from '@astryxdesign/core/Token';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Stepper, Step} from '@astryxdesign/core/Stepper';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {draftByRules, type BriefResult} from '@/lib/brief';
import {SparkleIcon} from '../icons';

const suggestions = [
  'Give everyone in Design $60 a month each and alert them at 80%.',
  'Platform squad shares $5,000 a month. Block at the limit, alert at 90%.',
  'Give Maya Cohen $300 this month, on Monitor.',
];

export function BriefStep({
  initialText,
  onDraft,
  onManual,
}: {
  initialText: string;
  onDraft: (text: string, result: BriefResult) => void;
  onManual: () => void;
}) {
  const router = useRouter();
  const [text, setText] = useState(initialText);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);

  const generate = async () => {
    setTried(true);
    const brief = text.trim();
    if (!brief) return;
    setBusy(true);
    let result: BriefResult;
    try {
      const res = await fetch('/api/draft', {
        method: 'POST',
        headers: {'content-type': 'application/json'},
        body: JSON.stringify({brief}),
      });
      if (!res.ok) throw new Error(String(res.status));
      result = (await res.json()) as BriefResult;
    } catch {
      result = {draft: draftByRules(brief), source: 'rules'};
    }
    setBusy(false);
    onDraft(brief, result);
  };

  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={3}>
            <Breadcrumbs>
              <BreadcrumbItem href="/budgets">Budgets</BreadcrumbItem>
              <BreadcrumbItem isCurrent>New budget</BreadcrumbItem>
            </Breadcrumbs>
            <HStack hAlign="between" vAlign="start" gap={4} wrap="wrap">
              <VStack gap={1}>
                <Heading level={1}>New budget</Heading>
                <Text color="secondary">All budgets reset Dec 1</Text>
              </VStack>
              <Button label="Cancel" onClick={() => router.push('/budgets')} />
            </HStack>
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={5} maxWidth={880}>
            <Stepper activeStep={0} label="New budget steps">
              <Step step={0} label="Brief" />
              <Step step={1} label="Define budget" />
            </Stepper>
            <Card>
              <VStack gap={4}>
                <HStack gap={2} vAlign="center">
                  <Icon icon={SparkleIcon} color="accent" />
                  <Heading level={2}>Describe the budget</Heading>
                </HStack>
                <TextArea
                  label="Describe the budget"
                  isLabelHidden
                  rows={4}
                  value={text}
                  onChange={setText}
                  placeholder="Who is it for, how much a month, and what should happen at the limit?"
                  hasAutoFocus
                  isDisabled={busy}
                  status={tried && !text.trim() ? {type: 'error', message: 'Describe the budget, or set it up manually.'} : undefined}
                />
                <VStack gap={2}>
                  <Text type="supporting" color="secondary">
                    Try one of these
                  </Text>
                  <HStack gap={2} wrap="wrap">
                    {suggestions.map(s => (
                      <Token key={s} label={s} onClick={() => setText(s)} isDisabled={busy} />
                    ))}
                  </HStack>
                </VStack>
                <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                  <Button variant="ghost" label="Set it up manually" onClick={onManual} isDisabled={busy} />
                  <Button variant="primary" label="Generate draft" isLoading={busy} onClick={generate} />
                </HStack>
              </VStack>
            </Card>
            <Text color="secondary">
              Pace Assistant fills in the form from your words. You check every field and see who is affected before
              anything is saved.
            </Text>
          </VStack>
        </LayoutContent>
      }
    />
  );
}

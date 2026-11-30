'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Layout, LayoutHeader, LayoutContent} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Button} from '@astryxdesign/core/Button';
import {TextArea} from '@astryxdesign/core/TextArea';
import {Stepper, Step} from '@astryxdesign/core/Stepper';
import {Breadcrumbs, BreadcrumbItem} from '@astryxdesign/core/Breadcrumbs';
import {draftByRules, type BriefResult} from '@/lib/brief';
import {Heading} from '@astryxdesign/core/Heading';
import {SparkleIcon} from '../icons';
import {FormSection} from './FormSection';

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

  const generate = async () => {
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
              <Heading level={1}>New budget</Heading>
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
            <FormSection
              icon={SparkleIcon}
              title="Describe the budget"
              description="Pace Assistant fills in the form from your words. You check every field before anything is saved.">
              <TextArea
                label="Brief"
                value={text}
                onChange={setText}
                rows={4}
                isRequired
                placeholder="Who is it for, how much a month, and what should happen at the limit?"
                hasAutoFocus
                isDisabled={busy}
              />
              <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                <Button variant="ghost" label="Set it up manually" onClick={onManual} isDisabled={busy} />
                <Button
                  variant="primary"
                  label="Generate draft"
                  isLoading={busy}
                  isDisabled={!text.trim()}
                  tooltip={text.trim() ? undefined : 'Describe the budget first, or set it up manually.'}
                  onClick={generate}
                />
              </HStack>
            </FormSection>
          </VStack>
        </LayoutContent>
      }
    />
  );
}

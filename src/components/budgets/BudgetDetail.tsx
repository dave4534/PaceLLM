'use client';

import {DetailHeader} from './DetailHeader';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {useToast} from '@astryxdesign/core/Toast';
import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {useBudgets} from '@/lib/store';
import {limitSuggestion, SIGN_OFF_ABOVE} from '@/lib/recommend';
import {FlagIcon, WarningIcon} from '../icons';
import {groups, personName, type BudgetRow} from '@/lib/data';
import {budgetConsumption} from '@/lib/forecast';
import {tokens, usd} from '@/lib/format';
import {Consumed, KindMark} from './parts';
import {PanelConsumption, TopConsumers} from './PanelParts';

export function BudgetDetail({
  budget,
  isOpen,
  onClose,
  onOpenPerson,
  onDelete,
  variant = 'page',
}: {
  budget: BudgetRow | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenPerson: (personId: string) => void;
  onDelete: (b: BudgetRow) => void;
  variant?: 'page' | 'panel';
}) {
  const router = useRouter();
  const toast = useToast();
  const {budgets, save} = useBudgets();
  const [requested, setRequested] = useState<string[]>([]);
  if (!budget || !isOpen) return null;
  const b = budget;
  // The agent's suggestion for this budget (Dave, 2026-12-01): an inline alert at the top of the panel.
  const tip = limitSuggestion(b, budgets);
  const applyTip = () => {
    if (!tip) return;
    if (tip.needsSignOff) {
      setRequested([...requested, b.id]);
      toast({body: `Request sent to #finance-approvals. ${b.name} stays at ${usd(b.limitUsd)} until someone approves.`, autoHideDuration: 12000});
      return;
    }
    const before = b;
    save({...b, limitUsd: tip.suggestedUsd});
    toast({
      body: `${b.name} raised to ${usd(tip.suggestedUsd)} a month.`,
      endContent: <Button size="sm" label="Undo" onClick={() => save(before)} />,
    });
  };
  const shared = b.type === 'Shared';
  const owner = groups.get(b.groupIds[0] ?? '')?.owner;

  // One person's own limit (an override) reads as a limit, with the person underneath (Dave, 2026-12-01).
  const personal = b.kind === 'Person' && b.personIds.length === 1;
  const title = personal ? 'Per-user limit' : b.name;
  const subtitle = personal ? personName(b.personIds[0]) : [
    b.kind,
    b.people === 1 ? '1 person' : `${b.people.toLocaleString('en-US')} people`,
    owner ? `Owner: ${personName(owner)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
      <Layout
        header={
          <DetailHeader title={title} subtitle={subtitle} startContent={<KindMark budget={b} size="lg" />} onClose={onClose} variant={variant} />
        }
        content={
          <LayoutContent padding={6}>
            <VStack gap={5} maxWidth={880}>
              {/* Same inline banner as the person panel, red when it is critical, orange as a warning. */}
              {tip && (
                <Card variant={tip.level === 'critical' ? 'red' : 'orange'} padding={3}>
                  <HStack hAlign="between" vAlign="center" gap={3} wrap="wrap">
                    <HStack gap={2} vAlign="center">
                      <Icon icon={tip.level === 'critical' ? FlagIcon : WarningIcon} />
                      <Text weight="medium">{tip.text}</Text>
                    </HStack>
                    <HStack gap={2}>
                      <Button size="sm" label="Edit budget" onClick={() => router.push(`/budgets/${b.id}/edit`)} />
                      {requested.includes(b.id) ? (
                        <Button size="sm" variant="approve" label="Requested" isDisabled />
                      ) : (
                        <Button
                          size="sm"
                          variant="approve"
                          label={tip.action}
                          tooltip={tip.needsSignOff ? `More than ${usd(SIGN_OFF_ABOVE)} extra a month, so finance signs off` : undefined}
                          onClick={applyTip}
                        />
                      )}
                    </HStack>
                  </HStack>
                </Card>
              )}
              <PanelConsumption name={b.name} series={budgetConsumption(b)} />
              {/* The budget itself, in a card like the other sections. */}
              <Card>
                <VStack gap={2}>
                  <HStack gap={2} vAlign="center" wrap="wrap">
                    <Token size="sm" label={b.status} />
                    {b.hardCap && <Token size="sm" label="Hard cap" />}
                    <Text hasTabularNumbers>
                      {shared
                        ? `${usd(b.consumedUsd)} of ${usd(b.limitUsd)} consumed (≈ ${tokens(b.consumedUsd)} tokens) · ${b.action}`
                        : `${usd(b.limitUsd)} ${b.people > 1 ? 'each' : 'per month'} (≈ ${tokens(b.limitUsd)} tokens) · ${b.action}`}
                    </Text>
                  </HStack>
                  <Consumed
                    name={b.name}
                    percent={b.consumedPercent}
                    caption={
                      shared || b.people <= 1
                        ? `${b.consumedPercent}% consumed · Resets Dec 1`
                        : `Highest person: ${b.consumedPercent}% consumed · Resets Dec 1`
                    }
                  />
                </VStack>
              </Card>

              <TopConsumers budget={b} onOpenPerson={onOpenPerson} />
            </VStack>
          </LayoutContent>
        }
        footer={
          <LayoutFooter hasDivider padding={4}>
            <HStack hAlign="between" gap={2} wrap="wrap">
              {b.source === 'default' ? <Text> </Text> : <Button variant="destructive" label="Delete budget" onClick={() => onDelete(b)} />}
              <HStack gap={2} wrap="wrap">
                <Button label="Duplicate" onClick={() => router.push(`/budgets/new?from=${b.id}`)} />
                <Button variant="primary" label="Edit budget" onClick={() => router.push(`/budgets/${b.id}/edit`)} />
              </HStack>
            </HStack>
          </LayoutFooter>
        }
      />
  );
}

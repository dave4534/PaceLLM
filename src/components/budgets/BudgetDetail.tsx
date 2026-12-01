'use client';

import {DetailHeader} from './DetailHeader';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {useRouter} from 'next/navigation';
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
  if (!budget || !isOpen) return null;
  const b = budget;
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

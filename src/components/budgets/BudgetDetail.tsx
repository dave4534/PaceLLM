'use client';

import {DetailHeader} from './DetailHeader';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Card} from '@astryxdesign/core/Card';
import {Button} from '@astryxdesign/core/Button';
import {useToast} from '@astryxdesign/core/Toast';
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
  const toast = useToast();
  const router = useRouter();
  if (!budget || !isOpen) return null;
  const b = budget;
  const shared = b.type === 'Shared';
  const owner = groups.get(b.groupIds[0] ?? '')?.owner;

  const subtitle = [
    b.kind,
    b.people === 1 ? '1 person' : `${b.people.toLocaleString('en-US')} people`,
    owner ? `Owner: ${personName(owner)}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
      <Layout
        header={
          <DetailHeader title={b.name} subtitle={subtitle} startContent={<KindMark budget={b} size="lg" />} onClose={onClose} variant={variant} />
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
                        : `${usd(b.limitUsd)} each (≈ ${tokens(b.limitUsd)} tokens) · ${b.action}`}
                    </Text>
                  </HStack>
                  <Consumed
                    name={b.name}
                    percent={b.consumedPercent}
                    status={b.status}
                    caption={
                      shared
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
                <Button label="Copy link" onClick={() => toast({body: 'Link copied.'})} />
                <Button label="Duplicate" onClick={() => router.push(`/budgets/new?from=${b.id}`)} />
                <Button variant="primary" label="Edit budget" onClick={() => router.push(`/budgets/${b.id}/edit`)} />
              </HStack>
            </HStack>
          </LayoutFooter>
        }
      />
  );
}

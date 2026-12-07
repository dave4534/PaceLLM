'use client';

import {DetailHeader} from './DetailHeader';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Card} from '@astryxdesign/core/Card';
import {Banner} from '@astryxdesign/core/Banner';
import {NavButton} from '@/components/NavButton';
import {Icon} from '@astryxdesign/core/Icon';
import {useBudgets} from '@/lib/store';
import {limitSuggestion} from '@/lib/recommend';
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
  variant = 'page',
}: {
  budget: BudgetRow | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenPerson: (personId: string) => void;
  variant?: 'page' | 'panel';
}) {
  const {budgets} = useBudgets();
  if (!budget || !isOpen) return null;
  const b = budget;
  // The agent's suggestion for this budget (Dave, 2026-12-01): an inline alert at the top of the panel.
  const tip = limitSuggestion(b, budgets);
  const shared = b.type === 'Shared pool';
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
              {/* Astryx's own Banner (Dave, 2026-12-01): its buttons take the banner's colour, as in Astryx's examples,
                  and the Slack mark is the same colour as the text. Spot test in this panel first. */}
              {tip && (
                <Banner
                  status={tip.level === 'critical' ? 'error' : 'warning'}
                  icon={<Icon icon={tip.level === 'critical' ? FlagIcon : WarningIcon} />}
                  title={tip.text}
                  collapsible={false}
                  // Only Edit budget on the banner (Dave, 2026-12-01: the Request button is gone).
                  endContent={<NavButton size="sm" variant="secondary" label="Edit budget" href={`/budgets/${b.id}/edit`} />}
                />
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
          // No Delete budget or Duplicate here (Dave, 2026-12-01): both stay in the row menu on Budgets.
          <LayoutFooter hasDivider padding={4}>
            <HStack hAlign="end" gap={2}>
              <NavButton variant="primary" label="Edit budget" href={`/budgets/${b.id}/edit`} />
            </HStack>
          </LayoutFooter>
        }
      />
  );
}

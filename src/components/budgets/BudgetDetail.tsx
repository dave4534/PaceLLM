'use client';

import {DetailHeader} from './DetailHeader';
import {BudgetForecastChart} from '../overview/Charts';
import {Layout, LayoutContent, LayoutFooter} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Grid} from '@astryxdesign/core/Grid';
import {Card} from '@astryxdesign/core/Card';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Token} from '@astryxdesign/core/Token';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {useToast} from '@astryxdesign/core/Toast';
import {useRouter} from 'next/navigation';
import {forecastOf, groups, personName, topConsumers, type BudgetRow} from '@/lib/data';
import {tokens, usd} from '@/lib/format';
import {Consumed, KindMark} from './parts';
import {EntityAvatar} from '@/components/EntityAvatar';

function Stat({label, value}: {label: string; value: string}) {
  return (
    <VStack gap={1}>
      <Text type="supporting" color="secondary">
        {label}
      </Text>
      <Text size="xl" weight="semibold" hasTabularNumbers>
        {value}
      </Text>
    </VStack>
  );
}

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
  const f = forecastOf(b);
  const shared = b.type === 'Shared';
  const owner = groups.get(b.groupIds[0] ?? '')?.owner;
  const top = topConsumers(b);
  const topMax = Math.max(...top.map(t => t.consumedUsd), 1);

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

              {shared && (
                <Card variant="muted">
                  <VStack gap={3}>
                    <HStack hAlign="between" vAlign="center">
                      <Heading level={2}>Forecast for November</Heading>
                      <Text type="supporting" color="secondary">
                        From the last 14 days
                      </Text>
                    </HStack>
                    <BudgetForecastChart budget={b} />
                    <Grid columns={3} gap={4}>
                      <Stat label={f.ranOut ? 'Ran out' : 'Ends the month at'} value={f.ranOut ?? usd(f.projectedUsd)} />
                      <Stat
                        label={b.action === 'Block' ? (f.ranOut ? 'Blocked since' : 'Blocked at limit') : 'At limit'}
                        value={b.action === 'Block' ? `${b.people} people` : 'Nobody blocked'}
                      />
                      <Stat label="Needed to Dec 1" value={usd(f.neededUsd)} />
                    </Grid>
                  </VStack>
                </Card>
              )}

              <VStack gap={3}>
                <Heading level={2}>Top consumers</Heading>
                {top.map(t => (
                  <HStack key={t.id} gap={3} vAlign="center">
                    <EntityAvatar id={t.id} name={t.name} />
                    <VStack gap={1} width="100%">
                      <HStack hAlign="between" gap={2}>
                        <Button variant="ghost" size="sm" label={t.name} onClick={() => onOpenPerson(t.id)} />
                        <Text hasTabularNumbers>{usd(t.consumedUsd)}</Text>
                      </HStack>
                      <ProgressBar
                        label={`${t.name}: ${usd(t.consumedUsd)} consumed`}
                        isLabelHidden
                        value={t.consumedUsd}
                        max={topMax}
                        variant="neutral"
                      />
                    </VStack>
                  </HStack>
                ))}
              </VStack>

              <Divider />
              <Text color="secondary">
                {b.alerts.length
                  ? b.alerts.map(a => `Alert at ${a.at_percent}% to ${a.to}`).join(' · ')
                  : 'No alerts. Nobody is warned before the limit.'}
              </Text>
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

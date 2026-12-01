'use client';

// Shared Overview parts, so every stat, every Top list and every bar row looks and reads the same.
import type {ReactNode} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {StackItem} from '@astryxdesign/core/Stack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {Ranked} from '@/lib/overview';
import {usd} from '@/lib/format';
import {EntityAvatar} from '@/components/EntityAvatar';

// "+12% vs. Oct": the percentage in bold. Red when it got worse, green when it got better, black when it barely moved.
// On every stat here more is worse (more consumed, more past limits, more blocked, more left unused).
// The sign carries the meaning too, so it never relies on colour alone.
export function Change({value}: {value: number | null}) {
  if (value === null) return null;
  const color = Math.abs(value) < 3 ? 'primary' : value > 0 ? 'negative' : 'positive';
  return (
    <Text color="secondary" size="lg" hasTabularNumbers>
      <Text weight="bold" color={color} size="lg">
        {value > 0 ? '+' : ''}
        {value.toLocaleString('en-US')}%
      </Text>{' '}
      vs. Oct
    </Text>
  );
}

// Label, the value, up to three words right under it, and the change pinned to the bottom of the card.
export function StatTile({label, value, detail, change, children}: {label: string; value: string; detail: string; change: number | null; children?: ReactNode}) {
  return (
    <Card height="100%">
      <VStack gap={2} height="100%">
        <Text type="label" color="secondary">
          {label}
        </Text>
        <VStack gap={0}>
          <Text type="stat" hasTabularNumbers>
            {value}
          </Text>
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {detail}
          </Text>
        </VStack>
        {/* Extra content (the provider bar) sits midway between the value and the change (Dave, 2026-12-01). */}
        {children && <StackItem size="fill" />}
        {children}
        <StackItem size="fill" />
        <Change value={change} />
      </VStack>
    </Card>
  );
}

// The top of every Overview card: the title, an optional small line under it, an optional action on the
// far side, and 8 px of extra room before the card's content.
export function CardTitle({title, detail, action}: {title: string; detail?: string; action?: ReactNode}) {
  return (
    // The action stays at the top right, even when a long title wraps onto a second line.
    <HStack hAlign="between" vAlign="start" gap={3} paddingBlockEnd={2}>
      <StackItem size="fill">
        <VStack gap={1}>
          <Heading level={2}>{title}</Heading>
          {detail && (
            <Text type="supporting" color="secondary">
              {detail}
            </Text>
          )}
        </VStack>
      </StackItem>
      {action}
    </HStack>
  );
}

// "View all" on a list card: a text link with no box around it, so it lines up with the card's right edge (Dave, 2026-12-01).
// Not part of this prototype: it does nothing.
export function ViewAll({of}: {of: string}) {
  return (
    // 4 px from the top centres it on the first line of the title.
    <HStack paddingBlockStart={1}>
      <Text textWrap="nowrap">
        <Link isStandalone color="primary" weight="medium" tooltip={`View all ${of}`} onClick={() => {}}>
          View all
        </Link>
      </Text>
    </HStack>
  );
}

// A ranked list: the name, who or what it belongs to, and this month's amount.
export function RankList({title, of, items}: {title: string; of: string; items: Ranked[]}) {
  return (
    <Card height="100%">
      <VStack gap={3}>
        <CardTitle title={title} action={<ViewAll of={of} />} />
        <RankRows items={items} />
      </VStack>
    </Card>
  );
}

// The rows of a ranked list, also used on their own in a side panel's tabs.
export function RankRows({items}: {items: Ranked[]}) {
  return (
        <VStack gap={3}>
          {items.map((it, i) => (
            <HStack key={it.id} gap={2} vAlign="center">
              <Text color="secondary" hasTabularNumbers>
                {i + 1}
              </Text>
              <EntityAvatar id={it.id} name={it.name} />
              <StackItem size="fill">
                <VStack gap={0}>
                  <Text weight="medium" maxLines={2}>
                    {it.name}
                  </Text>
                  <Text type="supporting" color="secondary" maxLines={1}>
                    {it.detail}
                  </Text>
                </VStack>
              </StackItem>
              <Text weight="semibold" hasTabularNumbers textWrap="nowrap">
                {usd(it.usd)}
              </Text>
            </HStack>
          ))}
        </VStack>
  );
}

// The bar colour for a percentage of a limit: green within, mustard from 80%, red from 100%.
export const variantForPercent = (p: number): 'success' | 'warning' | 'error' => (p >= 100 ? 'error' : p >= 80 ? 'warning' : 'success');

// One row of Budgets at risk and Top users: the name, its bar, the percentage, then a View button.
export function BarRow({
  avatar,
  name,
  percent,
  variant,
  labelWidth,
  onView,
}: {
  avatar: ReactNode;
  name: string;
  percent: number;
  variant: 'neutral' | 'success' | 'warning' | 'error';
  labelWidth: number;
  onView: () => void;
}) {
  return (
    <HStack gap={3} vAlign="center">
      {avatar}
      <VStack width={labelWidth}>
        <Text weight="medium" maxLines={1}>
          {name}
        </Text>
      </VStack>
      <StackItem size="fill">
        <ProgressBar label={`${name}: ${percent}% consumed`} isLabelHidden value={Math.min(percent, 100)} variant={variant} />
      </StackItem>
      <HStack width={44} hAlign="end">
        <Text hasTabularNumbers textWrap="nowrap">
          {percent}%
        </Text>
      </HStack>
      <Button size="sm" label="View" tooltip={`View ${name}`} onClick={onView} />
    </HStack>
  );
}

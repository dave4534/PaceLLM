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
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {Ranked} from '@/lib/overview';
import {usd} from '@/lib/format';
import {EntityAvatar} from '@/components/EntityAvatar';

// "+12% vs. Oct": the percentage in bold. Red when it got worse, green when it got better, black when it barely moved.
// On every stat here more is worse (more consumed, more past limits, more blocked, more left unused).
// The sign carries the meaning too, so it never relies on colour alone.
export function Change({value, size = 'lg'}: {value: number | null; size?: 'lg' | 'xl'}) {
  if (value === null) return null;
  const color = Math.abs(value) < 3 ? 'primary' : value > 0 ? 'negative' : 'positive';
  return (
    <Text color="secondary" size={size} hasTabularNumbers>
      <Text weight="bold" color={color} size={size}>
        {value > 0 ? '+' : ''}
        {value.toLocaleString('en-US')}%
      </Text>{' '}
      vs. Oct
    </Text>
  );
}

// Label, the value, up to three words right under it, and the change pinned to the bottom of the card.
// The change comes in two sizes: larger on a card with nothing else in it, regular beside a chart.
export function StatTile({label, value, detail, change, children}: {label: string; value: string; detail: string; change: number | null; children?: ReactNode}) {
  return (
    <Card height="100%">
      <VStack gap={2} height="100%">
        <Text type="label" color="secondary">
          {label}
        </Text>
        <VStack gap={0}>
          <Text type="display-3" weight="bold" hasTabularNumbers>
            {value}
          </Text>
          <Text type="supporting" color="secondary" hasTabularNumbers>
            {detail}
          </Text>
        </VStack>
        {children}
        <StackItem size="fill" />
        <Change value={change} size={children ? 'lg' : 'xl'} />
      </VStack>
    </Card>
  );
}

// A ranked list: the name, who or what it belongs to, and this month's amount.
export function RankList({title, items}: {title: string; items: Ranked[]}) {
  return (
    <Card height="100%">
      <VStack gap={3}>
        <Heading level={2}>{title}</Heading>
        <VStack gap={3}>
          {items.map((it, i) => (
            <HStack key={it.id} gap={3} vAlign="center">
              <Text color="secondary" hasTabularNumbers>
                {i + 1}
              </Text>
              <EntityAvatar id={it.id} name={it.name} />
              <StackItem size="fill">
                <VStack gap={0}>
                  <Text weight="medium" maxLines={1}>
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
      </VStack>
    </Card>
  );
}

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

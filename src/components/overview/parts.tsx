'use client';

// Two shared Overview parts, so every stat and every Top list looks and reads the same.
import type {ReactNode} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Badge} from '@astryxdesign/core/Badge';
import {Avatar} from '@astryxdesign/core/Avatar';
import type {Ranked} from '@/lib/overview';
import {usd} from '@/lib/format';

// "+12%" beside "vs Oct". More consumption reads as red, less as green, small moves stay neutral.
// The sign and the words carry the meaning, so it never relies on colour alone.
export function Change({value, versus = 'vs Oct'}: {value: number | null; versus?: string}) {
  if (value === null) return <Text type="supporting" color="secondary">New this month</Text>;
  const variant = Math.abs(value) < 3 ? 'neutral' : value > 0 ? 'red' : 'green';
  return (
    <HStack gap={1} vAlign="center">
      <Badge variant={variant} label={`${value > 0 ? '+' : ''}${value}%`} />
      <Text type="supporting" color="secondary">
        {versus}
      </Text>
    </HStack>
  );
}

// Label, then the value, then the change, then any supporting text or chart.
export function StatTile({label, value, change, children}: {label: string; value: string; change?: ReactNode; children?: ReactNode}) {
  return (
    <Card height="100%">
      <VStack gap={2}>
        <Text type="label" color="secondary">
          {label}
        </Text>
        <Text type="display-3" weight="bold" hasTabularNumbers>
          {value}
        </Text>
        {change}
        {children}
      </VStack>
    </Card>
  );
}

// A ranked list: this month's consumption, its share of the total, and the change vs October.
export function RankList({title, subtitle, items}: {title: string; subtitle: string; items: Ranked[]}) {
  return (
    <Card height="100%">
      <VStack gap={3}>
        <VStack gap={1}>
          <Heading level={2}>{title}</Heading>
          <Text type="supporting" color="secondary">
            {subtitle}
          </Text>
        </VStack>
        <VStack gap={3}>
          {items.map((it, i) => (
            <HStack key={it.id} gap={3} vAlign="center">
              <Text color="secondary" hasTabularNumbers>
                {i + 1}
              </Text>
              <Avatar name={it.name} size="sm" tooltip={false} />
              <VStack gap={0} width="100%">
                <HStack hAlign="between" gap={2}>
                  <Text weight="medium" maxLines={1}>
                    {it.name}
                  </Text>
                  <Text weight="semibold" hasTabularNumbers textWrap="nowrap">
                    {usd(it.usd)}
                  </Text>
                </HStack>
                <HStack hAlign="between" gap={2}>
                  <Text type="supporting" color="secondary" maxLines={1}>
                    {it.detail}
                  </Text>
                  <Text type="supporting" color="secondary" hasTabularNumbers textWrap="nowrap">
                    {it.share < 1 ? '<1' : it.share}% · {it.change === null ? 'new' : `${it.change > 0 ? '+' : ''}${it.change}%`}
                  </Text>
                </HStack>
              </VStack>
            </HStack>
          ))}
        </VStack>
      </VStack>
    </Card>
  );
}

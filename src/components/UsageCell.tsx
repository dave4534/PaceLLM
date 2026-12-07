'use client';

// THE bar in a table cell (Dave, 2026-12-07): every table that shows a usage bar in a cell draws this one part,
// so all of them look and read the same. It is the shared UsageBar with one line under it: "<N>% consumed",
// for example "103% consumed". Nothing else goes under the bar: status, amounts and actions have their own columns.
// scripts/check-consistency.ts fails the build if a table cell draws a bar any other way.
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {UsageBar} from '@/components/UsageBar';

export const usageCellText = (percent: number) => `${percent}% consumed`;

export function UsageCell({name, percent}: {name: string; percent: number}) {
  return (
    <VStack gap={1}>
      <UsageBar label={`${name}: ${usageCellText(percent)}`} percent={percent} />
      <Text type="supporting" hasTabularNumbers>
        {usageCellText(percent)}
      </Text>
    </VStack>
  );
}

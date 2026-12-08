'use client';

// THE bar in a table cell (Dave, 2026-12-07): every table that shows a usage bar in a cell draws this one part,
// so all of them look and read the same. It is the shared UsageBar with one line under it: "<N>% consumed",
// for example "103% consumed". Nothing else goes under the bar: status, amounts and actions have their own columns.
// scripts/check-consistency.ts fails the build if a table cell draws a bar any other way.
import {VStack} from '@astryxdesign/core/VStack';
import {Text} from '@astryxdesign/core/Text';
import {UsageBar} from '@/components/UsageBar';

// A bar in a table is never wider than 270 px: the Budgets bar was 310 px and Dave asked for 40 px less (2026-12-08).
export const USAGE_CELL_MAX_PX = 270;

export const usageCellText = (percent: number) => `${percent}% consumed`;

// isReplaced: a limit that no longer applies to this person (another one replaced it), shown in muted gray
// so it doesn't read as an alarm (Dave, 2026-12-08). The words stay "<N>% consumed".
export function UsageCell({name, percent, isReplaced = false}: {name: string; percent: number; isReplaced?: boolean}) {
  return (
    // 32 px of extra room after the bar, before the next column (Status) (Dave, 2026-12-08).
    <VStack gap={1} paddingInlineEnd={8} maxWidth={USAGE_CELL_MAX_PX + 32}>
      <UsageBar label={`${name}: ${usageCellText(percent)}${isReplaced ? ', replaced' : ''}`} percent={percent} isReplaced={isReplaced} />
      <Text type="supporting" hasTabularNumbers>
        {usageCellText(percent)}
      </Text>
    </VStack>
  );
}

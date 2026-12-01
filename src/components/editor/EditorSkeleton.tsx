'use client';

// What the budget form shows while it opens (Dave, 2026-12-01): the same shimmering blocks as the
// Overview's date-range reload, laid out like the form itself (page title, four form sections,
// Budget impact on the right), so the page doesn't jump when the real form arrives.
import {Layout, LayoutHeader, LayoutContent, LayoutPanel} from '@astryxdesign/core/Layout';
import {VStack} from '@astryxdesign/core/VStack';
import {Skeleton} from '@astryxdesign/core/Skeleton';

export function EditorSkeleton({label = 'Opening the budget'}: {label?: string}) {
  return (
    <Layout
      header={
        <LayoutHeader padding={6} paddingBlockEnd={4}>
          <VStack gap={3} aria-busy="true" aria-label={label}>
            <Skeleton width={180} height={16} radius={2} index={0} />
            <Skeleton width={320} height={32} radius={2} index={1} />
          </VStack>
        </LayoutHeader>
      }
      content={
        <LayoutContent padding={6}>
          <VStack gap={6}>
            <Skeleton height={260} radius={4} index={2} />
            <Skeleton height={320} radius={4} index={3} />
            <Skeleton height={160} radius={4} index={4} />
            <Skeleton height={220} radius={4} index={5} />
          </VStack>
        </LayoutContent>
      }
      end={
        <LayoutPanel label="Budget impact" width={320} padding={0}>
          <VStack height="100%" paddingBlock={6} paddingInlineEnd={6}>
            <Skeleton height={420} radius={4} index={6} />
          </VStack>
        </LayoutPanel>
      }
    />
  );
}

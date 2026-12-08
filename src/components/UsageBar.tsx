'use client';

// THE usage bar (Dave, 2026-12-03): every horizontal bar that shows consumed against a limit is this one part,
// so its colour, thickness and track change in one place. It wraps Astryx's ProgressBar.
//
// Three levels, picked only from the bar's own percent (usageVariant in src/lib/status-colors.ts):
//   default  = within budget, gray    (under 80%)
//   warning  = near the limit, yellow (80% to 99%)
//   critical = at or over the limit, red (100% and up)
// Colours and the 6 px thickness live in the theme (themes/pace/pace.theme.ts, from status-colors.ts).
// scripts/check-consistency.ts fails the build if any other file draws a ProgressBar.
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {usageVariant, type UsageVariant} from '@/lib/status-colors';

export type UsageLevel = 'default' | 'warning' | 'critical';
const levelOf: Record<UsageVariant, UsageLevel> = {success: 'default', warning: 'warning', error: 'critical'};
const variantOf: Record<UsageLevel, UsageVariant> = {default: 'success', warning: 'warning', critical: 'error'};

export function usageLevel(percent: number): UsageLevel {
  return levelOf[usageVariant(percent)];
}

export function UsageBar({
  label,
  percent,
  max = 100,
  limitMark = false,
  isReplaced = false,
}: {
  /** What the bar is about, read by screen readers, e.g. "Design: 53% consumed". */
  label: string;
  percent: number;
  /** 100 by default. Use 150 to show how far past the limit a budget went, with limitMark on. */
  max?: number;
  /** Draws a mark at 100% on the track: the limit. */
  limitMark?: boolean;
  /** A limit that no longer applies (replaced rows in a person's panel, the Cheat sheet): light gray instead of a usage colour. */
  isReplaced?: boolean;
}) {
  return (
    <ProgressBar
      label={label}
      isLabelHidden
      value={Math.min(percent, max)}
      max={max}
      marks={limitMark ? [{value: 100, label: 'Limit'}] : undefined}
      variant={isReplaced ? 'neutral' : variantOf[usageLevel(percent)]}
    />
  );
}

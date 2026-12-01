// The three usage colours, shared by every bar and chart (Dave, 2026-11-30).
// The same values are set on Astryx's ProgressBar in themes/pace/pace.theme.ts.
import {neutralPalettes} from '@astryxdesign/theme-neutral';

export const statusColor = {
  within: neutralPalettes.green.light[55],
  near: neutralPalettes.yellow.light[70],
  over: neutralPalettes.red.light[60],
};

// THE rule for every usage bar and chart mark (Dave, 2026-12-01): its colour comes only from its own
// consumed against its own limit. Red from 100%, mustard from 80%, green below. A status such as
// "Blocked by a shared budget" is told in words next to the bar, never by recolouring the bar.
// scripts/check-consistency.ts fails the build if a bar picks its colour any other way.
export const NEAR_PERCENT = 80;
export const OVER_PERCENT = 100;

export type UsageVariant = 'success' | 'warning' | 'error';
export function usageVariant(percent: number): UsageVariant {
  if (percent >= OVER_PERCENT) return 'error';
  if (percent >= NEAR_PERCENT) return 'warning';
  return 'success';
}

export function colorForPercent(percent: number): string {
  return {error: statusColor.over, warning: statusColor.near, success: statusColor.within}[usageVariant(percent)];
}

// The words under a usage bar in a table row or a Pace Assistant card (Dave, 2026-12-01): 30 characters
// at most, so they stay on one line at 14 px. "Consumed" is the column's name, so it is left out.
// For example "Within budget · highest 74%". scripts/check-consistency.ts checks every budget and person.
export const USAGE_CAPTION_MAX = 30;
export function usageCaption(status: string, percent: number, isHighest = false) {
  return `${status} · ${isHighest ? 'highest ' : ''}${percent}%`;
}

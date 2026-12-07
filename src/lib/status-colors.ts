// The three usage colours, shared by every bar and chart (Dave, 2026-11-30).
// The same values are set on Astryx's ProgressBar in themes/pace/pace.theme.ts.
import {neutralPalettes} from '@astryxdesign/theme-neutral';

// Quieter bars experiment (Dave, 2026-12-03): all three colours sit at ONE tone of the Neutral palette, so they
// match each other. Tone 60 is the lightest (quietest) tone where green, yellow and red all keep 3:1 against
// the white card, the WCAG 2.2 minimum for a graphic (green 3.0, yellow 3.2, red 3.4). Tone 65 fails green and yellow.
// The theme's ProgressBar reads the same values (themes/pace/pace.theme.ts).
export const USAGE_TONE = 60;
export const statusColor = {
  // Within budget is plain gray (Dave, 2026-12-03, idea 1 of the quieter bars experiment): colour is kept for
  // warning and critical only. The words beside each bar still say "Within budget". Neutral 60 keeps 3.2:1 on white.
  within: neutralPalettes.neutral.light[USAGE_TONE],
  near: neutralPalettes.yellow.light[USAGE_TONE],
  over: neutralPalettes.red.light[USAGE_TONE],
};
// Every usage bar is 6 px thick (Dave, 2026-12-03: 2 px thinner than Astryx's 8).
export const USAGE_BAR_PX = 6;

// THE rule for every usage bar and chart mark (Dave, 2026-12-01): its colour comes only from its own
// consumed against its own limit. Red from 100%, mustard from 80%, green below. A status such as
// "Blocked by a shared pool" is told in words next to the bar, never by recolouring the bar.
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

// The words under a usage bar in a Pace Assistant card (Dave, 2026-12-01; table cells use UsageCell): 30 characters
// at most, so they stay on one line at 14 px. "Consumed" is the column's name, so it is left out.
// For example "Within budget · highest 74%". scripts/check-consistency.ts checks every budget and person.
export const USAGE_CAPTION_MAX = 30;
export function usageCaption(status: string, percent: number, isHighest = false) {
  return `${status} · ${isHighest ? 'highest ' : ''}${percent}%`;
}

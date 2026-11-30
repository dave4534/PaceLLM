// The three usage colours, shared by every bar and chart (Dave, 2026-11-30).
// The same values are set on Astryx's ProgressBar in themes/pace/pace.theme.ts.
import {neutralPalettes} from '@astryxdesign/theme-neutral';
import type {BudgetStatus} from './data';

export const statusColor = {
  within: neutralPalettes.green.light[55],
  near: neutralPalettes.yellow.light[70],
  over: neutralPalettes.red.light[60],
};

export function colorForStatus(status: BudgetStatus | 'Deactivated'): string {
  if (status === 'Near limit') return statusColor.near;
  if (status === 'Exceeded' || status === 'Blocked') return statusColor.over;
  return statusColor.within;
}

export function colorForPercent(percent: number): string {
  if (percent >= 100) return statusColor.over;
  if (percent >= 80) return statusColor.near;
  return statusColor.within;
}

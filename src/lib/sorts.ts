// Sort orders for the Budgets, Users and Groups lists (Dave, 2026-12-06: "sort by who is most over budget").
// Each list opens on its first option. Ties fall back to this month's spend, then the name, so the order never jumps.
import type {BudgetRow} from './data';

export type SortList = 'budgets' | 'users' | 'groups' | 'requests' | 'decided';
export type Sorts = Record<SortList, string>;

export const sortOptions: Record<SortList, {value: string; label: string}[]> = {
  budgets: [
    {value: 'over', label: 'Most over limit'},
    {value: 'consumed', label: 'Most consumed'},
    {value: 'limit', label: 'Highest limit'},
    {value: 'name', label: 'Name A to Z'},
  ],
  users: [
    {value: 'over', label: 'Most over budget'},
    {value: 'limit', label: 'Highest limit'},
    {value: 'name', label: 'Name A to Z'},
  ],
  groups: [
    {value: 'over', label: 'Most over budget'},
    {value: 'perUser', label: 'Highest per-user limit'},
    {value: 'members', label: 'Most members'},
    {value: 'name', label: 'Name A to Z'},
  ],
  // Needs review: the request that hurts most first, then whoever has waited longest.
  requests: [
    {value: 'impact', label: 'Biggest impact'},
    {value: 'waiting', label: 'Waiting longest'},
    {value: 'amount', label: 'Largest amount'},
    {value: 'name', label: 'Name A to Z'},
  ],
  decided: [
    {value: 'newest', label: 'Newest first'},
    {value: 'oldest', label: 'Oldest first'},
    {value: 'name', label: 'Name A to Z'},
  ],
};

export const defaultSorts: Sorts = {budgets: 'over', users: 'over', groups: 'over', requests: 'impact', decided: 'newest'};

const byName = (a: {name: string}, z: {name: string}) => a.name.localeCompare(z.name);

export function sortBudgets(rows: BudgetRow[], by: string): BudgetRow[] {
  const key: Record<string, (b: BudgetRow) => number> = {
    over: b => b.consumedPercent,
    consumed: b => b.consumedUsd,
    limit: b => b.limitUsd,
  };
  const k = key[by];
  return [...rows].sort((a, z) => (k ? k(z) - k(a) || z.consumedUsd - a.consumedUsd : 0) || byName(a, z));
}

type PersonLike = {name: string; percent: number; limitUsd: number; thisMonth: number; shown?: {percent: number}};
export function sortUsers<T extends PersonLike>(rows: T[], by: string): T[] {
  const key: Record<string, (r: T) => number> = {over: r => r.shown?.percent ?? r.percent, limit: r => r.limitUsd};
  const k = key[by];
  return [...rows].sort((a, z) => (k ? k(z) - k(a) || z.thisMonth - a.thisMonth : 0) || byName(a, z));
}

// A group is "over budget" by its worst status first (the Status column), then by the fullest of its own budgets.
// Groups with no budget of their own come last.
type GroupLike = {
  name: string;
  members: number;
  thisMonth: number;
  pool: {consumedPercent: number} | null;
  overScore: number;
  perUser: {limitUsd: number} | null;
};
export function sortGroups<T extends GroupLike>(rows: T[], by: string): T[] {
  const key: Record<string, (r: T) => number> = {
    over: r => r.overScore,
    perUser: r => r.perUser?.limitUsd ?? -1,
    members: r => r.members,
  };
  const k = key[by];
  return [...rows].sort((a, z) => (k ? k(z) - k(a) || z.thisMonth - a.thisMonth : 0) || byName(a, z));
}

const impactRank = {critical: 2, warning: 1, info: 0} as const;
type RequestLike = {name: string; impact: keyof typeof impactRank; createdAt: string; amount: number};
export function sortRequests<T extends RequestLike>(rows: T[], by: string): T[] {
  const oldest = (a: T, z: T) => a.createdAt.localeCompare(z.createdAt);
  const cmp: Record<string, (a: T, z: T) => number> = {
    impact: (a, z) => impactRank[z.impact] - impactRank[a.impact] || oldest(a, z),
    waiting: oldest,
    amount: (a, z) => z.amount - a.amount || oldest(a, z),
  };
  return [...rows].sort((a, z) => (cmp[by]?.(a, z) ?? 0) || byName(a, z));
}

type DecidedLike = {name: string; at: number};
export function sortDecided<T extends DecidedLike>(rows: T[], by: string): T[] {
  const cmp: Record<string, (a: T, z: T) => number> = {newest: (a, z) => z.at - a.at, oldest: (a, z) => a.at - z.at};
  return [...rows].sort((a, z) => (cmp[by]?.(a, z) ?? 0) || byName(a, z));
}

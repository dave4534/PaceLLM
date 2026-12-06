// Sort orders for the Budgets, Users and Groups lists (Dave, 2026-12-06: "sort by who is most over budget").
// Each list opens on its first option. Ties fall back to this month's spend, then the name, so the order never jumps.
import type {BudgetRow} from './data';

export type SortList = 'budgets' | 'users' | 'groups';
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
    {value: 'thisMonth', label: 'Most consumed this month'},
    {value: 'lastMonth', label: 'Most consumed last month'},
    {value: 'name', label: 'Name A to Z'},
  ],
  groups: [
    {value: 'over', label: 'Most over budget'},
    {value: 'thisMonth', label: 'Most consumed this month'},
    {value: 'members', label: 'Most members'},
    {value: 'name', label: 'Name A to Z'},
  ],
};

export const defaultSorts: Sorts = {budgets: 'over', users: 'over', groups: 'over'};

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

type PersonLike = {name: string; percent: number; thisMonth: number; lastMonth: number};
export function sortUsers<T extends PersonLike>(rows: T[], by: string): T[] {
  const key: Record<string, (r: T) => number> = {over: r => r.percent, thisMonth: r => r.thisMonth, lastMonth: r => r.lastMonth};
  const k = key[by];
  return [...rows].sort((a, z) => (k ? k(z) - k(a) || z.thisMonth - a.thisMonth : 0) || byName(a, z));
}

// A group is "over budget" by its shared pool. Groups with no pool follow, by this month's spend.
type GroupLike = {name: string; members: number; thisMonth: number; pool: {consumedPercent: number} | null};
export function sortGroups<T extends GroupLike>(rows: T[], by: string): T[] {
  const key: Record<string, (r: T) => number> = {over: r => r.pool?.consumedPercent ?? -1, thisMonth: r => r.thisMonth, members: r => r.members};
  const k = key[by];
  return [...rows].sort((a, z) => (k ? k(z) - k(a) || z.thisMonth - a.thisMonth : 0) || byName(a, z));
}

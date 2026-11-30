import budgetsJson from '../../data/budgets.json';
import summaryJson from '../../data/summary_budgets.json';
import groupsJson from '../../data/groups.json';
import peopleJson from '../../data/people.json';
import {percent} from './format';

export type BudgetStatus =
  | 'Within budget'
  | 'Near limit'
  | 'Exceeded'
  | 'Blocked'
  | 'Applies to no one';

export type BudgetRow = {
  id: string;
  name: string;
  source: 'default' | 'group' | 'override';
  kind: 'Org-wide' | 'Group' | 'Person';
  appliesTo: string;
  people: number;
  type: 'Per user' | 'Shared';
  limitUsd: number;
  consumedUsd: number;
  allowanceUsd: number;
  consumedPercent: number;
  action: 'Monitor' | 'Block';
  hardCap: boolean;
  status: BudgetStatus;
};

type RawBudget = {
  id: string;
  name: string;
  type: 'per_user' | 'shared';
  source: 'default' | 'group' | 'override';
  targets: {groups?: string[]; people?: string[]};
  limit_usd: number;
  action: 'monitor' | 'block';
  hard_cap: boolean;
  deleted_at: string | null;
};
type RawSummary = {
  budget: string;
  applies_to_people: number;
  consumed_usd: number;
  allowance_usd?: number;
  consumed_percent?: number;
  highest_person_percent?: number;
  active: boolean;
  status: BudgetStatus;
};

const groupName = new Map((groupsJson as {id: string; name: string}[]).map(g => [g.id, g.name]));
const personName = new Map((peopleJson as {id: string; name: string}[]).map(p => [p.id, p.name]));
const summaries = new Map((summaryJson as unknown as RawSummary[]).map(s => [s.budget, s]));

function appliesTo(b: RawBudget): string {
  const groups = (b.targets.groups ?? []).map(id => groupName.get(id) ?? id);
  const people = (b.targets.people ?? []).map(id => personName.get(id) ?? id);
  return [...groups, ...people].join(', ');
}

export const budgets: BudgetRow[] = (budgetsJson as unknown as RawBudget[])
  .filter(b => !b.deleted_at && (summaries.get(b.id)?.active ?? true))
  .map(b => {
    const s = summaries.get(b.id);
    const consumed = s?.consumed_usd ?? 0;
    // A per-user budget is compared with everyone's allowance added up; a shared one with its single limit.
    const allowance = b.type === 'shared' ? b.limit_usd : (s?.allowance_usd ?? b.limit_usd);
    const everyone = (b.targets.groups ?? []).includes('g_everyone');
    return {
      id: b.id,
      name: b.name,
      source: b.source,
      kind: everyone ? 'Org-wide' : b.source === 'override' ? 'Person' : 'Group',
      appliesTo: appliesTo(b),
      people: s?.applies_to_people ?? 0,
      type: b.type === 'shared' ? 'Shared' : 'Per user',
      limitUsd: b.limit_usd,
      consumedUsd: consumed,
      allowanceUsd: allowance,
      // Shared: the pool's own percentage. Per user: the person closest to (or furthest past) their limit.
      consumedPercent:
        b.type === 'shared'
          ? (s?.consumed_percent ?? percent(consumed, allowance))
          : (s?.highest_person_percent ?? percent(consumed, allowance)),
      action: b.action === 'block' ? 'Block' : 'Monitor',
      hardCap: b.hard_cap,
      status: s?.status ?? 'Within budget',
    };
  });

export function countByStatus(rows: BudgetRow[], status: BudgetStatus): number {
  return rows.filter(r => r.status === status).length;
}

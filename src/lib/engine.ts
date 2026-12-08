// The conflict rule, in one place (Policy logic.md, Table A, and data/README.md).
// 1. An override set on the person by name. Several: the highest wins.
// 2. A hard cap from any of their groups. Several: the lowest wins.
// 3. The highest per-user budget among their groups. Equal amounts: Monitor wins.
// 4. The org default.
// Shared pools never compete: every one the person belongs to counts their usage.
import {
  agentConsumed,
  budgetById as baseById,
  groupIdsOf,
  membersOf,
  people,
  personSummaries,
  type BudgetRow,
  type BudgetStatus,
} from './data';
import {percent} from './format';

export type Why = 'override' | 'hard_cap' | 'highest_group' | 'org_default' | 'none';
export type Resolution = {budget: BudgetRow | null; why: Why; replaced: BudgetRow[]; shared: BudgetRow[]};

export function covers(b: BudgetRow, personId: string): boolean {
  if (b.personIds.includes(personId)) return true;
  const mine = groupIdsOf(personId);
  return b.groupIds.some(g => mine.includes(g));
}

export function coveredPeople(b: {groupIds: string[]; personIds: string[]}): string[] {
  const ids = new Set(b.personIds);
  for (const g of b.groupIds) for (const p of membersOf(g)) ids.add(p);
  return [...ids].filter(id => people.get(id)?.status !== 'deactivated');
}

export function resolve(personId: string, list: BudgetRow[]): Resolution {
  const mine = list.filter(b => covers(b, personId));
  const own = mine.filter(b => b.type === 'Per user');
  const shared = mine.filter(b => b.type === 'Shared pool');
  const overrides = own.filter(b => b.source === 'override').sort((a, z) => z.limitUsd - a.limitUsd);
  const caps = own.filter(b => b.source === 'group' && b.hardCap).sort((a, z) => a.limitUsd - z.limitUsd);
  const groupBudgets = own
    .filter(b => b.source === 'group' && !b.hardCap)
    .sort((a, z) => z.limitUsd - a.limitUsd || (a.action === 'Monitor' ? -1 : 1));
  const defaults = own.filter(b => b.source === 'default');

  let budget: BudgetRow | null = null;
  let why: Why = 'none';
  if (overrides.length) [budget, why] = [overrides[0], 'override'];
  else if (caps.length) [budget, why] = [caps[0], 'hard_cap'];
  else if (groupBudgets.length) [budget, why] = [groupBudgets[0], 'highest_group'];
  else if (defaults.length) [budget, why] = [defaults[0], 'org_default'];

  const order = [...overrides, ...caps, ...groupBudgets, ...defaults];
  return {budget, why, replaced: order.filter(b => b !== budget), shared};
}

export function consumedBy(personId: string): number {
  return personSummaries.get(personId)?.consumed_usd ?? 0;
}

export function statusFor(consumed: number, limit: number, action: 'Monitor' | 'Block'): BudgetStatus {
  const p = percent(consumed, limit);
  if (p >= 100) return action === 'Block' ? 'Blocked' : 'Exceeded';
  if (p >= 80) return 'Near limit';
  return 'Within budget';
}

// What an admin sees for one person, given the current list of budgets.
export type PersonView = Resolution & {
  consumedUsd: number;
  consumedPercent: number;
  status: BudgetStatus;
  blocking: BudgetRow[];
  blocksFirst: BudgetRow | null;
};

export function viewPerson(personId: string, list: BudgetRow[]): PersonView {
  const r = resolve(personId, list);
  const consumedUsd = consumedBy(personId);
  const limit = r.budget?.limitUsd ?? 0;
  const own = r.budget ? statusFor(consumedUsd, limit, r.budget.action) : 'Within budget';
  const blocking = [
    ...(r.budget && own === 'Blocked' ? [r.budget] : []),
    ...r.shared.filter(b => b.status === 'Blocked'),
  ];
  // The Block budget closest to its limit is the one that stops this person first.
  const nearest = [
    ...(r.budget?.action === 'Block' ? [{b: r.budget, p: percent(consumedUsd, limit)}] : []),
    ...r.shared.filter(b => b.action === 'Block').map(b => ({b, p: b.consumedPercent})),
  ].sort((a, z) => z.p - a.p)[0];
  return {
    ...r,
    consumedUsd,
    consumedPercent: percent(consumedUsd, limit),
    status: blocking.length ? 'Blocked' : own,
    blocking,
    blocksFirst: nearest?.b ?? null,
  };
}

// What the person can really spend this month (Dave, 2026-12-08: "86% on one hand, blocked on the other").
// The tightest of the money left on their per-user limit and on every shared pool that blocks at its limit.
// For example Maya: $28 left on her $200, but Platform squad's pool has $0 left, so she has $0 to spend.
// `by` is the limit that sets the number: the per-user limit, or the shared pool that leaves less.
export function leftToSpend(v: PersonView): {usd: number; by: BudgetRow | null} {
  if (!v.budget) return {usd: 0, by: null};
  let best = {usd: Math.max(v.budget.limitUsd - v.consumedUsd, 0), by: v.budget as BudgetRow};
  for (const b of v.shared) {
    if (b.action !== 'Block') continue;
    const left = Math.max(b.limitUsd - b.consumedUsd, 0);
    if (left < best.usd) best = {usd: left, by: b};
  }
  return best;
}

// Recompute a budget's own row after it is created or edited.
export function refreshRow(b: BudgetRow, list: BudgetRow[]): BudgetRow {
  // An agent's own budget: the agent's usage since Nov 1 against one amount. It covers no people.
  if (b.agentIds?.length) {
    const consumedUsd = b.agentIds.reduce((sum, id) => sum + agentConsumed(id), 0);
    return {
      ...b,
      people: 0,
      consumedUsd,
      allowanceUsd: b.limitUsd,
      consumedPercent: percent(consumedUsd, b.limitUsd),
      status: statusFor(consumedUsd, b.limitUsd, b.action),
      ranOutOn: null,
    };
  }
  const ids = coveredPeople(b);
  if (b.type === 'Shared pool') {
    const base = baseById.get(b.id);
    // A new shared pool counts usage from the day it is created, so it starts at zero.
    const consumedUsd = base ? base.consumedUsd : 0;
    return {
      ...b,
      people: ids.length,
      consumedUsd,
      allowanceUsd: b.limitUsd,
      consumedPercent: percent(consumedUsd, b.limitUsd),
      status: ids.length ? statusFor(consumedUsd, b.limitUsd, b.action) : 'Applies to no one',
      ranOutOn: consumedUsd >= b.limitUsd ? (base?.ranOutOn ?? null) : null,
    };
  }
  const applies = ids.filter(id => resolve(id, list).budget?.id === b.id);
  const consumed = applies.map(consumedBy);
  const highest = Math.max(0, ...consumed);
  return {
    ...b,
    people: applies.length,
    consumedUsd: consumed.reduce((a, c) => a + c, 0),
    allowanceUsd: b.limitUsd * Math.max(applies.length, 1),
    consumedPercent: percent(highest, b.limitUsd),
    status: applies.length ? statusFor(highest, b.limitUsd, b.action) : 'Applies to no one',
  };
}

// ---- Budget impact: what a draft changes, before it is saved (use case 5) ----

export type Impact = {
  covered: string[];
  up: string[];
  down: string[];
  same: string[];
  alreadyOver: string[]; // people who would be blocked right away
  liftsHardCap: {person: string; cap: BudgetRow}[];
  sharedConsumedUsd: number;
  monthlyIncreaseUsd: number; // extra spend the change allows per month
};

export function impactOf(before: BudgetRow[], after: BudgetRow[], draft: BudgetRow): Impact {
  const covered = coveredPeople(draft);
  const up: string[] = [];
  const down: string[] = [];
  const same: string[] = [];
  const alreadyOver: string[] = [];
  const liftsHardCap: Impact['liftsHardCap'] = [];
  let increase = 0;
  const old = before.find(b => b.id === draft.id);

  if (draft.type === 'Shared pool') {
    const consumed = old
      ? old.consumedUsd
      : draft.agentIds?.length
        ? draft.agentIds.reduce((sum, id) => sum + agentConsumed(id), 0)
        : covered.reduce((sum, id) => sum + consumedBy(id), 0);
    return {
      covered,
      up,
      down,
      same: covered,
      alreadyOver: old && draft.action === 'Block' && consumed >= draft.limitUsd ? covered : [],
      liftsHardCap,
      sharedConsumedUsd: consumed,
      monthlyIncreaseUsd: Math.max(draft.limitUsd - (old?.limitUsd ?? 0), 0),
    };
  }

  for (const id of covered) {
    const a = resolve(id, before);
    const z = resolve(id, after);
    const was = a.budget?.limitUsd ?? 0;
    const now = z.budget?.limitUsd ?? 0;
    if (now > was) up.push(id);
    else if (now < was) down.push(id);
    else same.push(id);
    increase += now - was;
    const wasBlocked = a.budget ? statusFor(consumedBy(id), was, a.budget.action) === 'Blocked' : false;
    if (z.budget && !wasBlocked && statusFor(consumedBy(id), now, z.budget.action) === 'Blocked') {
      alreadyOver.push(id);
    }
    if (draft.source === 'override' && z.budget?.id === draft.id) {
      const cap = z.replaced.find(b => b.hardCap && b.limitUsd < draft.limitUsd);
      if (cap) liftsHardCap.push({person: id, cap});
    }
  }
  return {covered, up, down, same, alreadyOver, liftsHardCap, sharedConsumedUsd: 0, monthlyIncreaseUsd: Math.max(increase, 0)};
}

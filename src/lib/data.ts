import budgetsJson from '../../data/budgets.json';
import summaryJson from '../../data/summary_budgets.json';
import groupsJson from '../../data/groups.json';
import peopleJson from '../../data/people.json';
import summaryPeopleJson from '../../data/summary_people.json';
import membershipsJson from '../../data/memberships.json';
import requestsJson from '../../data/requests.json';
import actionsJson from '../../data/agent_actions.json';
import orgJson from '../../data/org.json';
import alertsSentJson from '../../data/alerts_sent.json';
import summaryKpisJson from '../../data/summary_kpis.json';
import summaryGroupsJson from '../../data/summary_groups.json';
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
  kind: 'Org-wide' | 'Group' | 'Person' | 'Agent';
  appliesTo: string;
  groupIds: string[];
  personIds: string[];
  agentIds?: string[]; // a budget on an agent's own usage
  people: number;
  type: 'Per user' | 'Shared pool';
  limitUsd: number;
  consumedUsd: number;
  allowanceUsd: number;
  consumedPercent: number;
  action: 'Monitor' | 'Block';
  hardCap: boolean;
  status: BudgetStatus;
  ranOutOn: string | null;
  alerts: {at_percent: number; to: string; message?: string; recipients?: string[]}[];
  daily: number[];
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
  alerts?: {at_percent: number; to: string}[];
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
  ran_out_on?: string | null;
  daily_cumulative_usd?: number[];
};
type RawPerson = {id: string; name: string; title: string; department: string; status: string};
type RawGroup = {id: string; name: string; built_in: boolean; owner: string; deleted_at?: string | null};

export type PersonSummary = {
  person: string;
  status: BudgetStatus | 'Deactivated';
  effective_budget?: string;
  effective_limit_usd?: number;
  effective_action?: 'block' | 'monitor';
  why?: 'override' | 'hard_cap' | 'highest_group' | 'org_default';
  source_tag?: 'Override' | 'Group' | 'Default';
  replaced?: {budget: string; limit_usd: number}[];
  shared_budgets?: string[];
  consumed_usd: number;
  consumed_last_month_usd: number; // October, for the Users table
  consumed_percent?: number;
  blocking_budgets?: string[];
  blocks_first?: string | null;
  daily_cumulative_usd?: number[];
  lifts_hard_cap?: boolean;
};

const rawPeople = peopleJson as unknown as RawPerson[];
const rawGroups = groupsJson as unknown as RawGroup[];
export const people = new Map(rawPeople.map(p => [p.id, p]));
export const groups = new Map(rawGroups.map(g => [g.id, g]));
const summaries = new Map((summaryJson as unknown as RawSummary[]).map(s => [s.budget, s]));
export const personSummaries = new Map(
  (summaryPeopleJson as unknown as PersonSummary[]).map(p => [p.person, p]),
);

const memberships = (membershipsJson as {person: string; group: string; left: string | null}[]).filter(
  m => !m.left,
);
const groupsOfPerson = new Map<string, string[]>();
const peopleOfGroup = new Map<string, string[]>();
for (const m of memberships) {
  groupsOfPerson.set(m.person, [...(groupsOfPerson.get(m.person) ?? []), m.group]);
  peopleOfGroup.set(m.group, [...(peopleOfGroup.get(m.group) ?? []), m.person]);
}

// Each group's true usage per month (every request counts against every group it belongs to), for the Groups table.
const groupMonths = new Map(
  (summaryGroupsJson as {group: string; consumed_usd_by_month: Record<string, number>}[]).map(g => [g.group, g.consumed_usd_by_month]),
);
export function groupConsumed(groupId: string, month: '2026-08' | '2026-09' | '2026-10' | '2026-11'): number {
  return groupMonths.get(groupId)?.[month] ?? 0;
}
// Groups that still exist (Hackathon was deleted on Nov 18).
export const liveGroups = rawGroups.filter(g => !g.deleted_at);

export function personName(id: string): string {
  return people.get(id)?.name ?? id;
}
export function firstName(id: string): string {
  return personName(id).split(' ')[0];
}
export function groupNamesOf(personId: string): string[] {
  return (groupsOfPerson.get(personId) ?? []).map(g => groups.get(g)?.name ?? g);
}
export function groupIdsOf(personId: string): string[] {
  return groupsOfPerson.get(personId) ?? [];
}
export function membersOf(groupId: string): string[] {
  return peopleOfGroup.get(groupId) ?? [];
}

function toRow(b: RawBudget): BudgetRow {
  const s = summaries.get(b.id);
  const consumed = s?.consumed_usd ?? 0;
  // A per-user budget is compared with everyone's allowance added up; a shared one with its single limit.
  const allowance = b.type === 'shared' ? b.limit_usd : (s?.allowance_usd ?? b.limit_usd);
  const groupIds = b.targets.groups ?? [];
  const personIds = b.targets.people ?? [];
  const everyone = groupIds.includes('g_everyone');
  return {
    id: b.id,
    name: b.name,
    source: b.source,
    kind: everyone ? 'Org-wide' : b.source === 'override' ? 'Person' : 'Group',
    appliesTo: [...groupIds.map(g => groups.get(g)?.name ?? g), ...personIds.map(personName)].join(', '),
    groupIds,
    personIds,
    people: s?.applies_to_people ?? 0,
    type: b.type === 'shared' ? 'Shared pool' : 'Per user',
    limitUsd: b.limit_usd,
    consumedUsd: consumed,
    allowanceUsd: allowance,
    // Shared: the pool's own percentage. Per user: the person closest to (or furthest past) their limit.
    consumedPercent:
      b.type === 'shared'
        ? (s?.consumed_percent ?? percent(consumed, allowance))
        : (s?.highest_person_percent ?? s?.consumed_percent ?? percent(consumed, allowance)),
    action: b.action === 'block' ? 'Block' : 'Monitor',
    hardCap: b.hard_cap,
    status: s?.status ?? 'Within budget',
    ranOutOn: s?.ran_out_on ?? null,
    alerts: b.alerts ?? [],
    daily: s?.daily_cumulative_usd ?? [],
  };
}

const allBudgets = (budgetsJson as unknown as RawBudget[]).map(toRow);
export const budgetById = new Map(allBudgets.map(b => [b.id, b]));
export const budgets: BudgetRow[] = (budgetsJson as unknown as RawBudget[])
  .filter(b => !b.deleted_at && (summaries.get(b.id)?.active ?? true))
  .map(b => budgetById.get(b.id)!);

export function countByStatus(rows: BudgetRow[], status: BudgetStatus): number {
  return rows.filter(r => r.status === status).length;
}

// ---- Shared pool detail: forecast and top consumers ----

export type Forecast = {
  ranOut: string | null; // "Nov 26" when the pool already reached its limit
  projectedUsd: number; // where the month ends at the last 14 days' pace
  neededUsd: number; // limit that would have covered the month
  dailyPaceUsd: number;
};

export function forecastOf(b: BudgetRow): Forecast {
  const d = b.daily;
  const last = d.length ? d[d.length - 1] : b.consumedUsd;
  const window = Math.min(14, Math.max(d.length - 1, 1));
  const pace = d.length > 1 ? (last - d[d.length - 1 - window]) / window : 0;
  const daysLeft = Math.max(30 - d.length, 0);
  const projected = last + pace * daysLeft;
  return {
    ranOut: b.ranOutOn ? shortDate(b.ranOutOn) : null,
    projectedUsd: projected,
    neededUsd: Math.ceil(Math.max(projected, last) / 50) * 50,
    dailyPaceUsd: pace,
  };
}

export function topConsumers(b: BudgetRow, n = 4): {id: string; name: string; consumedUsd: number}[] {
  const ids = new Set<string>(b.personIds);
  for (const g of b.groupIds) for (const p of membersOf(g)) ids.add(p);
  return [...ids]
    .map(id => ({id, name: personName(id), consumedUsd: personSummaries.get(id)?.consumed_usd ?? 0}))
    .sort((a, z) => z.consumedUsd - a.consumedUsd)
    .slice(0, n);
}

export function shortDate(iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[m - 1]} ${d}`;
}

// When something happened, counted back from today (Nov 30): "Today", "Yesterday", "3 days ago",
// up to "14 days ago". Older than two weeks shows the date, with a dot after a shortened month ("Nov. 2").
const TODAY = '2026-11-30'; // the mock data's today (data/README.md)

export function timeAgo(iso: string): string {
  const days = Math.round((Date.parse(TODAY) - Date.parse(iso.slice(0, 10))) / 86_400_000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days <= 14) return `${days} days ago`;
  const [, m, d] = iso.split('-').map(Number);
  const months = ['Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June', 'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.'];
  return `${months[m - 1]} ${d}`;
}

// How long a request has waited, for the Waiting column on Needs review: "Today", "1 day", "7 days".
export function waitingFor(iso: string): string {
  const days = Math.round((Date.parse(TODAY) - Date.parse(iso.slice(0, 10))) / 86_400_000);
  return days <= 0 ? 'Today' : days === 1 ? '1 day' : `${days} days`;
}

// ---- Requests (Needs review) ----

export type Request = {
  id: string;
  created_at: string;
  requester: string;
  type: 'more_for_person' | 'more_for_group' | 'transfer' | 'raise_budget' | 'new_budget';
  to?: string | null;
  group?: string;
  budget?: string;
  amount_usd: number;
  reason: string;
  duration: string;
  approver: string;
  approver_ok: boolean | null;
  status: string;
};

export const requests = requestsJson as unknown as Request[];

// People who left the company this month but are still in their groups, so their limits still sit there
// (data/summary_kpis.json left_company). The "Clean up after people leave" suggestion reads this.
export const leftCompany = (summaryKpisJson as unknown as {
  left_company: {count: number; limits_usd: number; people: {person: string; left: string; limit_usd: number}[]};
}).left_company;
export const openRequests = requests.filter(
  r => r.status === 'needs_your_decision' || r.status === 'waiting_for_owner',
);

// ---- Agent actions (Decided, on Requests) ----

export type AgentAction = {
  id: string;
  date: string;
  type: string;
  about: {person?: string; budget?: string; source?: string; group?: string};
  what_happened: string;
  what_the_agent_did: string;
  agent_did_short: string;
  status: 'Approved' | 'Escalated' | 'Alerted';
  basis: string;
  request: string | null;
  undone: boolean;
};

export const agentActions = (actionsJson as unknown as AgentAction[])
  .slice()
  .sort((a, z) => z.date.localeCompare(a.date));

// Why the agent could not decide alone, in plain words (Agent policy in data/org.json).
// Why the agent could not decide alone: the value under "Needs you because" on Needs review.
export function escalationReason(r: Request): string {
  const who = firstName(r.requester);
  const cap = personSummaries.get(r.type === 'transfer' && r.to ? r.to : r.requester);
  if (r.type === 'raise_budget') return 'It is a lasting change, not just this month.';
  if (r.type === 'new_budget') return 'Only you can add a budget.';
  if (r.status === 'waiting_for_owner') {
    return `It waits for ${personName(r.approver)}, the group owner. You can decide now.`;
  }
  if (cap?.why === 'hard_cap') {
    const name = r.type === 'transfer' && r.to ? firstName(r.to) : who;
    return `${name} is under a hard cap.`;
  }
  const limit = personSummaries.get(r.requester)?.effective_limit_usd ?? 0;
  if (limit && r.amount_usd > limit * 0.25) {
    return 'It is over the 25% the agent may approve alone.';
  }
  return 'It is outside what the agent may approve alone.';
}

// escalationReason in a few words, as a chip on the Needs review row (Dave, 2026-12-01).
export function escalationTag(r: Request): string {
  const cap = personSummaries.get(r.type === 'transfer' && r.to ? r.to : r.requester);
  if (r.type === 'raise_budget') return 'Lasting change';
  if (r.type === 'new_budget') return 'Only admins add budgets';
  if (r.status === 'waiting_for_owner') return "Owner hasn't answered";
  if (cap?.why === 'hard_cap') return 'Under a hard cap';
  const limit = personSummaries.get(r.requester)?.effective_limit_usd ?? 0;
  if (limit && r.amount_usd > limit * 0.25) return 'Over agent limit';
  return 'Outside agent policy';
}

// Who an agent action is about, for the Decided tab (Dave, 2026-12-01): the person who
// asked when there was a request, otherwise the person, agent or group it concerns.
const sourceNames = new Map(
  // Agents drop the word "agent", as in the Overview's Top agents: the avatar already says it.
  (orgJson as unknown as {sources: {id: string; name: string}[]}).sources.map(x => [x.id, x.name.replace(/ agent$/, '')]),
);
// Agents a budget can apply to (Dave, 2026-12-01): an agent's own budget counts only that agent's usage.
type RawSource = {id: string; name: string; type: string; owner?: {group?: string; person?: string}};
export const agents = new Map(
  (orgJson as unknown as {sources: RawSource[]}).sources.filter(s => s.type === 'agent').map(s => [s.id, s]),
);
const bySourceUsd = (summaryKpisJson as unknown as {consumed_by_source_usd: Record<string, number>}).consumed_by_source_usd;
export function agentConsumed(agentId: string): number {
  return bySourceUsd[agentId] ?? 0;
}
export function agentOwnerName(agentId: string): string {
  const o = agents.get(agentId)?.owner;
  return o?.group ? (groups.get(o.group)?.name ?? '') : o?.person ? personName(o.person) : '';
}

export function actionWho(a: AgentAction): {id: string; name: string} {
  const asked = a.request ? requests.find(r => r.id === a.request)?.requester : undefined;
  const person = asked ?? a.about.person;
  if (person) return {id: person, name: personName(person)};
  if (a.about.source) return {id: a.about.source, name: sourceNames.get(a.about.source) ?? a.about.source};
  const group = a.about.group ?? (a.about.budget ? budgetById.get(a.about.budget)?.groupIds[0] : undefined);
  if (group) return {id: group, name: groups.get(group)?.name ?? group};
  return {id: 'org', name: 'Everyone'};
}

// Alerts already sent this month, from data/alerts_sent.json.
type AlertSent = {date: string; budget: string; recipient: {person?: string}; channel: string; at_percent: number};
const alertsSent = alertsSentJson as AlertSent[];

// The latest alert a person got for one budget, or undefined if none was sent.
export function alertSentTo(personId: string, budgetId: string): AlertSent | undefined {
  return alertsSent
    .filter(a => a.recipient.person === personId && a.budget === budgetId)
    .sort((a, z) => z.at_percent - a.at_percent || z.date.localeCompare(a.date))[0];
}

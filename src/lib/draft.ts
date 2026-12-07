// The budget form's working copy, and how it becomes a saved budget.
import {agents, groups, membersOf, personName, type BudgetRow} from './data';
import {poss, usd} from './format';
import {consumedBy, refreshRow} from './engine';

// `message` is set only when the admin wrote their own words. Without it the standard message is sent.
export type AlertDef = {percent: number; via: 'Slack DM' | 'Email'; message?: string};
export type Target = {kind: 'group' | 'person' | 'agent'; id: string};
export type Draft = {
  id: string;
  name: string;
  nameEdited: boolean;
  target: Target | null;
  type: 'Per user' | 'Shared pool';
  limit: number | null;
  hardCap: boolean;
  action: 'Monitor' | 'Block';
  alerts: AlertDef[];
};

export function emptyDraft(): Draft {
  return {
    id: `b_new_${Date.now().toString(36)}`,
    name: '',
    nameEdited: false,
    target: null,
    type: 'Per user',
    limit: null,
    hardCap: false,
    action: 'Block',
    alerts: [{percent: 80, via: 'Slack DM'}],
  };
}

export function targetName(t: Target | null): string {
  if (!t) return '';
  if (t.kind === 'agent') return agents.get(t.id)?.name ?? t.id;
  return t.kind === 'group' ? (groups.get(t.id)?.name ?? t.id) : personName(t.id);
}

// Data model, decision 14: the name fills in from the target and type until the admin types their own.
export function autoName(d: Draft): string {
  if (!d.target) return '';
  // An agent's name already says what it is, so its budget is named after it alone.
  // A budget for one person is named after the person alone (Dave, 2026-12-01).
  if (d.target.kind === 'agent' || d.target.kind === 'person') return targetName(d.target);
  return `${targetName(d.target)} · ${d.type}`;
}

export function draftFrom(b: BudgetRow): Draft {
  return {
    id: b.id,
    name: b.name,
    nameEdited: true,
    target: b.agentIds?.[0] ? {kind: 'agent', id: b.agentIds[0]} : b.personIds[0] ? {kind: 'person', id: b.personIds[0]} : b.groupIds[0] ? {kind: 'group', id: b.groupIds[0]} : null,
    type: b.type,
    limit: b.limitUsd,
    hardCap: b.hardCap,
    action: b.action,
    alerts: b.alerts.map(a => ({percent: a.at_percent, via: /email/i.test(a.to) ? 'Email' : 'Slack DM', ...(a.message ? {message: a.message} : {})})),
  };
}

// Who an alert reaches (data/README.md, rule 6).
export function alertAudience(d: Pick<Draft, 'type' | 'action'>): string {
  if (d.type === 'Per user') return 'the person';
  return d.action === 'Block' ? 'every member' : 'admins';
}

// The standard alert message (language guidelines, decision 18). Words in braces fill in for each person.
// The first sentence is the subject line.
export function standardMessage(d: Pick<Draft, 'type' | 'action' | 'target'>): string {
  const shared = d.type === 'Shared pool' && d.target?.kind === 'group';
  const subject = shared
    ? `${poss(targetName(d.target))} shared pool is {percent}% consumed.`
    : `You've consumed {percent}% of your monthly AI budget.`;
  const reset = shared ? 'It resets {reset date}.' : 'Your budget resets {reset date}.';
  const atLimit =
    d.action === 'Block'
      ? 'At 100%, new requests are blocked until then. Need more? Ask your admin.'
      : 'At 100%, requests continue, and your admin is notified.';
  return `${subject} {consumed} of {limit} consumed. ${reset} ${atLimit}`;
}

// The message as one person would get it.
export function fillMessage(template: string, percent: number, limit: number): string {
  return template
    .replaceAll('{percent}', String(percent))
    .replaceAll('{consumed}', usd((limit * percent) / 100))
    .replaceAll('{limit}', usd(limit))
    .replaceAll('{reset date}', 'Dec 1');
}

export function toRow(d: Draft, list: BudgetRow[], original?: BudgetRow): BudgetRow {
  const person = d.target?.kind === 'person';
  // An agent's budget is one amount for that agent's own usage, so it works like a shared pool with no people.
  const agent = d.target?.kind === 'agent';
  const row: BudgetRow = {
    id: d.id,
    name: d.name.trim() || autoName(d),
    source: original?.source ?? (person ? 'override' : 'group'),
    kind: original?.kind ?? (agent ? 'Agent' : person ? 'Person' : d.target?.id === 'g_everyone' ? 'Org-wide' : 'Group'),
    appliesTo: targetName(d.target),
    groupIds: d.target?.kind === 'group' ? [d.target.id] : [],
    personIds: person && d.target ? [d.target.id] : [],
    ...(agent && d.target ? {agentIds: [d.target.id]} : {}),
    people: 0,
    type: person ? 'Per user' : agent ? 'Shared pool' : d.type,
    limitUsd: d.limit ?? 0,
    consumedUsd: original?.consumedUsd ?? 0,
    allowanceUsd: 0,
    consumedPercent: 0,
    action: d.action,
    hardCap: !person && !agent && d.type === 'Per user' && d.hardCap,
    status: 'Within budget',
    ranOutOn: original?.ranOutOn ?? null,
    alerts: d.alerts.map(a => ({
      at_percent: a.percent,
      to: `${agent ? "the agent's owner" : alertAudience(d)}${a.via === 'Email' ? ' by email' : ''}`,
      ...(a.message ? {message: a.message} : {}),
    })),
    daily: original?.daily ?? [],
  };
  const next = [...list.filter(b => b.id !== row.id), row];
  return refreshRow(row, next);
}

// Presets from what the group's members really consumed (wireframe L).
export function presetsFor(groupId: string): {label: string; amount: number; covers: number}[] {
  const used = membersOf(groupId).map(consumedBy).sort((a, z) => a - z);
  if (used.length < 3) return [];
  const at = (q: number) => Math.max(10, Math.ceil(used[Math.min(used.length - 1, Math.floor(q * used.length))] / 10) * 10);
  const out = [
    {label: 'Light', amount: at(0.7), covers: 70},
    {label: 'Standard', amount: at(0.9), covers: 90},
    {label: 'Heavy', amount: at(0.99), covers: 99},
  ];
  return out.filter((p, i) => i === 0 || p.amount > out[i - 1].amount);
}

// Edit budget autosaves the form as a draft while the admin types. The live budget only changes on
// "Save changes". Kept in memory: the prototype has no server to save to.
export const savedDrafts = new Map<string, Draft>();

export type Version = {n: number; when: string; by: string; byId: string; limit: number; action: Draft['action']};

// Earlier versions of a budget. The mock data has no edit history, so these are made up from the
// budget itself: it started lower and was raised twice.
export function versionsOf(b: BudgetRow): Version[] {
  const step = (f: number) => Math.max(10, Math.round((b.limitUsd * f) / 10) * 10);
  return [
    {n: 3, when: 'Nov 29, 10:21 PM', by: 'Alex Rivera', byId: 'p_alex', limit: b.limitUsd, action: b.action === 'Block' ? 'Monitor' : 'Block'},
    {n: 2, when: 'Nov 28, 9:21 PM', by: 'Pace Assistant', byId: 'a_pace_assistant', limit: step(0.8), action: b.action},
    {n: 1, when: 'Nov 27, 10:21 PM', by: 'Alex Rivera', byId: 'p_alex', limit: step(0.6), action: b.action},
  ];
}

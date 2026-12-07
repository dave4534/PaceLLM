// The budget form's working copy, and how it becomes a saved budget.
import {agents, groups, membersOf, personName, type BudgetRow} from './data';
import {poss, usd} from './format';
import {consumedBy, refreshRow} from './engine';

// `message` is set only when the admin wrote their own words. Without it the standard message is sent.
// `recipients` is set only when the admin picked who gets the alert. Without it the alert goes to the
// budget's usual audience (alertAudience). Ids are people, groups, or one of RECIPIENT_ROLES.
export type AlertDef = {percent: number; via: 'Slack DM' | 'Email'; message?: string; recipients?: string[]};
export type Target = {kind: 'group' | 'person' | 'agent'; id: string};
export type Draft = {
  id: string;
  name: string;
  nameEdited: boolean;
  target: Target | null;
  // Applies to can hold several people and groups (Eyal, 2026-12-06). `target` is the first, `more` the rest.
  // An agent's budget is always for that agent alone.
  more?: Target[];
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

// Everyone the budget applies to, in the order picked.
export function targetsOf(d: Pick<Draft, 'target' | 'more'>): Target[] {
  return d.target ? [d.target, ...(d.more ?? [])] : [];
}

// A budget for exactly one person is an override. With several people it is a group-style budget.
export function isOverride(d: Pick<Draft, 'target' | 'more'>): boolean {
  return d.target?.kind === 'person' && !d.more?.length;
}

// "Design", "Design and Maya Cohen", "Design, Data science and 2 more".
export function targetsName(d: Pick<Draft, 'target' | 'more'>): string {
  const names = targetsOf(d).map(targetName);
  if (names.length <= 2) return names.join(' and ');
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]}`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

// Who an alert can go to besides people and groups (Eyal, 2026-12-06: the person, the FinOps admin, a department head).
export const RECIPIENT_ROLES: Record<string, {label: string; description: string}> = {
  'role:each': {label: 'Each person', description: 'Everyone the budget applies to, one by one'},
  'role:members': {label: 'Every member', description: 'Everyone who shares the budget'},
  'role:admins': {label: 'Budget admins', description: 'Alex and anyone else who manages budgets'},
  'role:owner': {label: "Agent's owner", description: 'The person who runs the agent'},
};

// The recipient an alert starts with: who it reaches today (data/README.md, rule 6).
export function defaultRecipient(d: Pick<Draft, 'target' | 'more' | 'type' | 'action'>): string {
  if (d.target?.kind === 'agent') return 'role:owner';
  if (isOverride(d)) return d.target!.id;
  const a = alertAudience(d);
  return a === 'the person' ? 'role:each' : a === 'every member' ? 'role:members' : 'role:admins';
}

export function recipientName(id: string): string {
  if (RECIPIENT_ROLES[id]) return RECIPIENT_ROLES[id].label;
  if (groups.has(id)) return groups.get(id)!.name;
  if (agents.has(id)) return agents.get(id)!.name;
  return personName(id);
}

// "Each person", "Each person and Alex Rivera", "Alex Rivera, Finance and 1 more".
// `inSentence` lowercases the roles, for "Slack DM to each person".
export function recipientsName(ids: string[], inSentence = false): string {
  const names = ids.map(id => (inSentence && RECIPIENT_ROLES[id] ? recipientName(id).toLowerCase() : recipientName(id)));
  if (names.length <= 2) return names.join(' and ');
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`;
}

export function recipientsOf(a: AlertDef, d: Pick<Draft, 'target' | 'more' | 'type' | 'action'>): string[] {
  return a.recipients?.length ? a.recipients : [defaultRecipient(d)];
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
  if (d.target.kind === 'agent') return targetName(d.target);
  // A budget for one person says it is an override, so the row doesn't read like a user (Eyal and Dave, 2026-12-07).
  if (isOverride(d)) return `${targetName(d.target)} · Override`;
  return `${targetsName(d)} · ${d.type}`;
}

export function draftFrom(b: BudgetRow): Draft {
  return {
    id: b.id,
    name: b.name,
    nameEdited: true,
    ...(() => {
      const all: Target[] = b.agentIds?.length
        ? b.agentIds.map(id => ({kind: 'agent' as const, id}))
        : [...b.groupIds.map(id => ({kind: 'group' as const, id})), ...b.personIds.map(id => ({kind: 'person' as const, id}))];
      return {target: all[0] ?? null, ...(all.length > 1 ? {more: all.slice(1)} : {})};
    })(),
    type: b.type,
    limit: b.limitUsd,
    hardCap: b.hardCap,
    action: b.action,
    alerts: b.alerts.map(a => ({
      percent: a.at_percent,
      via: /email/i.test(a.to) ? 'Email' : 'Slack DM',
      ...(a.message ? {message: a.message} : {}),
      ...(a.recipients?.length ? {recipients: a.recipients} : {}),
    })),
  };
}

// Who an alert reaches (data/README.md, rule 6).
export function alertAudience(d: Pick<Draft, 'type' | 'action'>): string {
  if (d.type === 'Per user') return 'the person';
  return d.action === 'Block' ? 'every member' : 'admins';
}

// The standard alert message (language guidelines, decision 18). Words in braces fill in for each person.
// The first sentence is the subject line.
export function standardMessage(d: Pick<Draft, 'type' | 'action' | 'target' | 'more'>): string {
  const shared = d.type === 'Shared pool' && d.target?.kind === 'group';
  const subject = shared
    ? `${poss(targetsName(d))} shared pool is {percent}% consumed.`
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
  const person = isOverride(d);
  const all = targetsOf(d);
  // An agent's budget is one amount for that agent's own usage, so it works like a shared pool with no people.
  const agent = d.target?.kind === 'agent';
  const row: BudgetRow = {
    id: d.id,
    name: d.name.trim() || autoName(d),
    source: original?.source ?? (person ? 'override' : 'group'),
    kind: original?.kind ?? (agent ? 'Agent' : person ? 'Person' : all.some(t => t.id === 'g_everyone') ? 'Org-wide' : 'Group'),
    // The same "A, B" list the data gives a budget with several targets (data.ts).
    appliesTo: agent || person ? targetName(d.target) : all.map(targetName).join(', '),
    groupIds: all.filter(t => t.kind === 'group').map(t => t.id),
    personIds: agent ? [] : all.filter(t => t.kind === 'person').map(t => t.id),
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
      to: `${a.recipients?.length ? recipientsName(a.recipients, true) : agent ? "the agent's owner" : alertAudience(d)}${a.via === 'Email' ? ' by email' : ''}`,
      ...(a.message ? {message: a.message} : {}),
      ...(a.recipients?.length ? {recipients: a.recipients} : {}),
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

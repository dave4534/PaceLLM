// "Suggested budgets" on New budget: budgets the product suggests from recent activity.
// Three reasons, all read from data/: a group created in the last two weeks with no budget of its own,
// a new hire (joined the org in the last two weeks), and an agent created in the last two weeks.
// Every card on the page is drawn from one of these, so this list is the single source of truth.
import groupsJson from '../../data/groups.json';
import membershipsJson from '../../data/memberships.json';
import orgJson from '../../data/org.json';
import kpisJson from '../../data/summary_kpis.json';
import {groups, membersOf, people, personName, personSummaries, type BudgetRow} from './data';

const TODAY = '2026-11-30'; // the mock data's today (data/README.md)
const RECENT_DAYS = 14;

export type SuggestionTarget = {kind: 'group' | 'person' | 'agent'; id: string};
export type BudgetSuggestion = {
  id: string;
  target: SuggestionTarget;
  name: string;
  detail: string; // one short line under the name, e.g. "New team · 8 people"
  limit: number;
  type: 'Per user' | 'Shared pool';
  action: 'Monitor' | 'Block';
  alertPercent: number;
  why: string; // the inline note: "Suggested because ...", 65 characters at most (Dave, 2026-12-01)
};

type RawGroup = {id: string; name: string; built_in?: boolean; created_at?: string; deleted_at?: string | null};
type RawMembership = {person: string; group: string; joined: string; left: string | null};
type Source = {id: string; name: string; type: string; created_at?: string; owner?: {group?: string; person?: string}; models: string[]};

const daysAgo = (iso: string) => Math.round((Date.parse(TODAY) - Date.parse(iso)) / 86_400_000);
const recent = (iso?: string) => Boolean(iso) && daysAgo(iso!) >= 0 && daysAgo(iso!) <= RECENT_DAYS;
// Round up to a tidy amount, so a suggestion reads like one a person would pick.
const tidy = (n: number, step: number) => Math.max(step, Math.ceil(n / step) * step);
const ago = (iso: string) => {
  const d = daysAgo(iso);
  return d === 0 ? 'today' : d === 1 ? 'yesterday' : `${d} days ago`;
};
// The card's reason: one full sentence naming who and when, 65 characters at most (Dave, 2026-12-01).
// A long name falls back to the short form, so the sentence never runs over.
const because = (long: string, short: string) => (`Suggested because ${long}`.length <= 65 ? `Suggested because ${long}` : `Suggested because ${short}`);
const median = (xs: number[]) => {
  const s = [...xs].sort((a, z) => a - z);
  // The lower middle, so one runaway (like the looping Log summarizer) can't inflate a suggestion.
  return s.length ? s[Math.floor((s.length - 1) / 2)] : 0;
};
const consumedOf = (pid: string) => personSummaries.get(pid)?.consumed_usd ?? 0;

function newGroups(rows: BudgetRow[]): BudgetSuggestion[] {
  return (groupsJson as RawGroup[])
    .filter(g => !g.built_in && !g.deleted_at && recent(g.created_at) && membersOf(g.id).length > 0)
    .filter(g => !rows.some(b => b.source === 'group' && b.groupIds.includes(g.id)))
    .map(g => {
      const members = membersOf(g.id);
      const typical = median(members.map(consumedOf));
      return {
        id: `group:${g.id}`,
        target: {kind: 'group', id: g.id},
        name: g.name,
        detail: `New group · ${members.length} people`,
        limit: tidy(typical * 1.25, 10),
        type: 'Per user',
        action: 'Block',
        alertPercent: 80,
        why: because(`${g.name} was created ${ago(g.created_at!)}.`, `this group was created ${ago(g.created_at!)}.`),
      };
    });
}

function newHires(rows: BudgetRow[]): BudgetSuggestion[] {
  return (membershipsJson as RawMembership[])
    .filter(m => m.group === 'g_everyone' && !m.left && recent(m.joined) && people.get(m.person)?.status === 'active')
    .filter(m => !rows.some(b => b.source === 'override' && b.personIds.includes(m.person)))
    .map(m => {
      const p = people.get(m.person)!;
      const peers = [...people.values()].filter(x => x.department === p.department && x.id !== p.id && x.status === 'active');
      const typical = median(peers.map(x => consumedOf(x.id)));
      return {
        id: `person:${p.id}`,
        target: {kind: 'person', id: p.id},
        name: p.name,
        detail: `New hire · ${p.department}`,
        // Never below what already applies to them: the point is a firm limit while they find their feet, not a cut.
        limit: Math.max(tidy(typical * 1.25, 10), personSummaries.get(p.id)?.effective_limit_usd ?? 0),
        type: 'Per user',
        action: 'Block',
        alertPercent: 80,
        why: because(`${p.name.split(' ')[0]} is a new hire who joined ${ago(m.joined)}.`, `they're a new hire who joined ${ago(m.joined)}.`),
      };
    });
}

function newAgents(rows: BudgetRow[]): BudgetSuggestion[] {
  const sources = (orgJson as unknown as {sources: Source[]}).sources;
  const bySource = (kpisJson as unknown as {consumed_by_source_usd: Record<string, number>}).consumed_by_source_usd;
  const running = sources.filter(s => s.type === 'agent' && !recent(s.created_at) && (bySource[s.id] ?? 0) > 0);
  return sources
    .filter(s => s.type === 'agent' && recent(s.created_at))
    .filter(s => !rows.some(b => b.agentIds?.includes(s.id)))
    .map(s => {
      const model = s.models[0];
      const alike = running.filter(a => a.models.includes(model));
      const typical = median((alike.length ? alike : running).map(a => bySource[a.id]));
      const owner = s.owner?.group ? (groups.get(s.owner.group)?.name ?? '') : s.owner?.person ? personName(s.owner.person) : '';
      return {
        id: `agent:${s.id}`,
        target: {kind: 'agent', id: s.id},
        name: s.name,
        detail: owner ? `New agent · ${owner}` : 'New agent',
        limit: tidy(typical * 1.25, 50),
        type: 'Per user',
        action: 'Block',
        alertPercent: 80,
        why: because(`${s.name} was created ${ago(s.created_at!)}.`, `this agent was created ${ago(s.created_at!)}.`),
      };
    });
}

// A mix of groups, people and agents, taking one of each kind in turn, four at most (Dave asked for at least four).
export function budgetSuggestions(rows: BudgetRow[], max = 4): BudgetSuggestion[] {
  const lists = [newGroups(rows), newHires(rows), newAgents(rows)];
  const out: BudgetSuggestion[] = [];
  for (let i = 0; out.length < max && lists.some(l => l.length > i); i++) {
    for (const l of lists) if (l[i] && out.length < max) out.push(l[i]);
  }
  return out;
}

// A draft budget read from one sentence. The server asks Claude; if Claude can't be reached,
// the same shape is filled by the simple rules below so the screen still works.
import {agents, groups, people} from './data';
import type {Draft} from './draft';

export type BriefDraft = {
  targetKind: 'group' | 'person' | 'agent' | 'unknown';
  targetName: string;
  type: 'per_user' | 'shared';
  limitUsd: number | null;
  action: 'monitor' | 'block';
  hardCap: boolean;
  alertPercents: number[];
  reasons: {target: string; type: string; limit: string; action: string; alerts: string};
};

export type BriefResult = {draft: BriefDraft; source: 'assistant' | 'rules'};

// Edit distance between two short strings, for names typed or heard slightly differently ("Leah" for "Lea").
function distance(a: string, b: string): number {
  const row = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const keep = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = keep;
    }
  }
  return row[b.length];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();

// The one active person whose name is closest to what was written, allowing small spelling slips.
// Returns null when nobody is close or two people are equally close, so it never guesses between people.
export function findPersonByName(written: string): string | null {
  const w = norm(written);
  if (!w) return null;
  const parts = w.split(' ');
  let best: {id: string; score: number} | null = null;
  let tie = false;
  for (const p of people.values()) {
    if (p.status === 'deactivated') continue;
    const n = norm(p.name);
    const [first, ...rest] = n.split(' ');
    const last = rest.join(' ');
    let score = Infinity;
    if (n === w) score = 0;
    else if (parts.length > 1) {
      const [wf, ...wr] = parts;
      const wl = wr.join(' ');
      const d = distance(wf, first) + distance(wl, last);
      if (d <= 2 && distance(wl, last) <= 1) score = d;
    } else if (w.length >= 4 && (distance(w, first) <= 1 || distance(w, last) <= 1)) score = 3;
    if (score === Infinity) continue;
    if (!best || score < best.score) {
      best = {id: p.id, score};
      tie = false;
    } else if (score === best.score) tie = true;
  }
  return best && !tie ? best.id : null;
}

// When nothing matches, the closest name, so the form can ask "Did you mean ...?" instead of staying blank.
export function closestName(written: string): string | null {
  const w = norm(written);
  if (!w) return null;
  let best: {name: string; d: number} | null = null;
  const names = [...[...people.values()].filter(p => p.status !== 'deactivated').map(p => p.name), ...[...groups.values()].map(g => g.name), ...[...agents.values()].map(a => a.name)];
  for (const name of names) {
    const d = distance(w, norm(name));
    if (!best || d < best.d) best = {name, d};
  }
  return best && best.d <= Math.max(3, Math.floor(w.length / 3)) ? best.name : null;
}

// What the form says under Applies to: the brief's own reason, or why nothing was picked.
export function targetReason(d: BriefDraft): string {
  if (findTarget(d) || !d.targetName.trim()) return d.reasons.target;
  const near = closestName(d.targetName);
  return near ? `No one called ${d.targetName}. Did you mean ${near}?` : `No one called ${d.targetName}. Pick from the list.`;
}

export function findTarget(d: BriefDraft): {kind: 'group' | 'person' | 'agent'; id: string} | null {
  const name = d.targetName.trim().toLowerCase();
  if (!name) return null;
  const agent = [...agents.values()].find(a => norm(a.name) === norm(name) || norm(a.name) === `${norm(name)} agent`);
  if (agent && d.targetKind !== 'person' && d.targetKind !== 'group') return {kind: 'agent', id: agent.id};
  const g = [...groups.values()].find(x => x.name.toLowerCase() === name) ??
    [...groups.values()].find(x => name.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(name));
  if (g && d.targetKind !== 'person') return {kind: 'group', id: g.id};
  const p = findPersonByName(d.targetName);
  if (p) return {kind: 'person', id: p};
  if (agent) return {kind: 'agent', id: agent.id};
  return g ? {kind: 'group', id: g.id} : null;
}

export function draftByRules(brief: string): BriefDraft {
  const text = brief.toLowerCase();
  const group = [...groups.values()]
    .filter(g => text.includes(g.name.toLowerCase()))
    .sort((a, z) => z.name.length - a.name.length)[0];
  const words = norm(brief).split(' ');
  const pairId = words.slice(0, -1).map((w, i) => findPersonByName(`${w} ${words[i + 1]}`)).find(Boolean);
  const person = pairId ? people.get(pairId) : undefined;
  const agent = [...agents.values()].find(a => text.includes(a.name.toLowerCase()) || text.includes(a.name.toLowerCase().replace(/ agent$/, '')));
  const money = brief.match(/\$\s?([\d,]+)/);
  const alerts = [...brief.matchAll(/(\d{1,3})\s?%/g)].map(m => Number(m[1])).filter(n => n > 0 && n < 100);
  const noBlock = /(don'?t|do not|never|without) block|monitor|only log|just log/.test(text);
  const shared = /\bshare|shared|pool|together|whole (team|group)\b/.test(text);
  return {
    targetKind: person ? 'person' : agent ? 'agent' : group ? 'group' : /everyone|whole (org|company)/.test(text) ? 'group' : 'unknown',
    // A capitalised name after "for" that matches no one is kept, so the form can say it wasn't found.
    targetName: person?.name ?? agent?.name ?? group?.name ?? brief.match(/\bfor ([A-Z][a-z]+(?: [A-Z][a-z]+)?)/)?.[1] ?? (/everyone|whole (org|company)/.test(text) ? 'Everyone' : ''),
    type: shared && !person ? 'shared' : 'per_user',
    limitUsd: money ? Number(money[1].replace(/,/g, '')) : null,
    action: noBlock ? 'monitor' : 'block',
    hardCap: /hard cap/.test(text),
    alertPercents: alerts.length ? alerts : [80],
    reasons: {
      target: person || agent || group ? 'Named in your brief' : 'No group or person found in your brief',
      type: shared ? 'Your brief says the group shares it' : 'Each person gets their own amount',
      limit: money ? 'Amount from your brief' : 'No amount found in your brief',
      action: noBlock ? 'Your brief says not to block' : 'Block is the default at the limit',
      alerts: alerts.length ? 'From your brief' : 'Default alert at 80%',
    },
  };
}

// Where a draft came from: the brief box on New budget, or a request typed in Pace Assistant.
// Both go through readBrief and briefToDraft, so the same words fill the form the same way.
export type BriefInfo = {
  text: string;
  source: 'assistant' | 'rules';
  via: 'brief' | 'chat' | 'suggestion';
  reasons: BriefDraft['reasons'];
  // A name in the brief that matches no one in the org, and the closest one if any (Dave, 2026-12-01).
  notFound?: {written: string; closest: string | null};
};

export async function readBrief(brief: string): Promise<BriefResult> {
  try {
    const res = await fetch('/api/draft', {
      method: 'POST',
      headers: {'content-type': 'application/json'},
      body: JSON.stringify({brief}),
    });
    if (!res.ok) throw new Error(String(res.status));
    return (await res.json()) as BriefResult;
  } catch {
    return {draft: draftByRules(brief), source: 'rules'};
  }
}

export function briefToDraft(d: BriefDraft): Partial<Draft> {
  const target = findTarget(d);
  return {
    target,
    type: target?.kind === 'person' ? 'Per user' : d.type === 'shared' ? 'Shared pool' : 'Per user',
    limit: d.limitUsd && d.limitUsd > 0 ? Math.round(d.limitUsd) : null,
    hardCap: d.hardCap && d.type === 'per_user' && target?.kind === 'group',
    action: d.action === 'monitor' ? 'Monitor' : 'Block',
    alerts: [...new Set(d.alertPercents.map(Math.round).filter(n => n > 0 && n <= 999))].map(percent => ({percent, via: 'Slack DM' as const})),
  };
}

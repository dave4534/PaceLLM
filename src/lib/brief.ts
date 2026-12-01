// A draft budget read from one sentence. The server asks Claude; if Claude can't be reached,
// the same shape is filled by the simple rules below so the screen still works.
import {groups, people} from './data';
import type {Draft} from './draft';

export type BriefDraft = {
  targetKind: 'group' | 'person' | 'unknown';
  targetName: string;
  type: 'per_user' | 'shared';
  limitUsd: number | null;
  action: 'monitor' | 'block';
  hardCap: boolean;
  alertPercents: number[];
  reasons: {target: string; type: string; limit: string; action: string; alerts: string};
};

export type BriefResult = {draft: BriefDraft; source: 'assistant' | 'rules'};

export function findTarget(d: BriefDraft): {kind: 'group' | 'person'; id: string} | null {
  const name = d.targetName.trim().toLowerCase();
  if (!name) return null;
  const g = [...groups.values()].find(x => x.name.toLowerCase() === name) ??
    [...groups.values()].find(x => name.includes(x.name.toLowerCase()) || x.name.toLowerCase().includes(name));
  if (g && d.targetKind !== 'person') return {kind: 'group', id: g.id};
  const p = [...people.values()].find(x => x.name.toLowerCase() === name);
  if (p) return {kind: 'person', id: p.id};
  return g ? {kind: 'group', id: g.id} : null;
}

export function draftByRules(brief: string): BriefDraft {
  const text = brief.toLowerCase();
  const group = [...groups.values()]
    .filter(g => text.includes(g.name.toLowerCase()))
    .sort((a, z) => z.name.length - a.name.length)[0];
  const person = [...people.values()].find(p => text.includes(p.name.toLowerCase()));
  const money = brief.match(/\$\s?([\d,]+)/);
  const alerts = [...brief.matchAll(/(\d{1,3})\s?%/g)].map(m => Number(m[1])).filter(n => n > 0 && n < 100);
  const noBlock = /(don'?t|do not|never|without) block|monitor|only log|just log/.test(text);
  const shared = /\bshare|shared|pool|together|whole (team|group)\b/.test(text);
  return {
    targetKind: person ? 'person' : group ? 'group' : /everyone|whole (org|company)/.test(text) ? 'group' : 'unknown',
    targetName: person?.name ?? group?.name ?? (/everyone|whole (org|company)/.test(text) ? 'Everyone' : ''),
    type: shared && !person ? 'shared' : 'per_user',
    limitUsd: money ? Number(money[1].replace(/,/g, '')) : null,
    action: noBlock ? 'monitor' : 'block',
    hardCap: /hard cap/.test(text),
    alertPercents: alerts.length ? alerts : [80],
    reasons: {
      target: person || group ? 'Named in your brief' : 'No group or person found in your brief',
      type: shared ? 'Your brief says the group shares it' : 'Each person gets their own amount',
      limit: money ? 'Amount from your brief' : 'No amount found in your brief',
      action: noBlock ? 'Your brief says not to block' : 'Block is the default at the limit',
      alerts: alerts.length ? 'From your brief' : 'Default alert at 80%',
    },
  };
}

// Where a draft came from: the brief box on New budget, or a request typed in Pace Assistant.
// Both go through readBrief and briefToDraft, so the same words fill the form the same way.
export type BriefInfo = {text: string; source: 'assistant' | 'rules'; via: 'brief' | 'chat' | 'suggestion'; reasons: BriefDraft['reasons']};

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
    type: target?.kind === 'person' ? 'Per user' : d.type === 'shared' ? 'Shared' : 'Per user',
    limit: d.limitUsd && d.limitUsd > 0 ? Math.round(d.limitUsd) : null,
    hardCap: d.hardCap && d.type === 'per_user' && target?.kind === 'group',
    action: d.action === 'monitor' ? 'Monitor' : 'Block',
    alerts: [...new Set(d.alertPercents.map(Math.round).filter(n => n > 0 && n < 100))].map(percent => ({percent, via: 'Slack DM' as const})),
  };
}

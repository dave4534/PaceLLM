// The dashboard's numbers: this month's totals from the mock data, plus whatever the admin changed this session.
import kpisJson from '../../data/summary_kpis.json';
import {people, personSummaries, shortDate, type BudgetRow} from './data';
import {resolve} from './engine';

type Kpis = {
  consumed_this_month_usd: number;
  consumed_vs_last_month_percent: number;
  consumed_by_model_usd: Record<string, number>;
  consumed_by_provider_usd: Record<string, number>;
  blocked_requests: number;
  people_who_hit_a_limit: number;
  people_active: number;
  hit_a_limit_percent: number;
  unused_individual_allowance_usd: number;
  people_blocked_by_day: {date: string; people_blocked: number}[];
  consumed_by_day_usd: {date: string; usd: number}[];
};

export const kpis = kpisJson as unknown as Kpis;

const providerNames: Record<string, string> = {anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google'};
const modelNames: Record<string, string> = {
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-haiku-5-5': 'Claude Haiku 5.5',
  'gpt-5': 'GPT-5',
  'gpt-5-mini': 'GPT-5 mini',
  'gemini-2-5-pro': 'Gemini 2.5 Pro',
  'gemini-2-5-flash': 'Gemini 2.5 Flash',
};

export const daily = (() => {
  let total = 0;
  return kpis.consumed_by_day_usd.map((d, i) => {
    total += d.usd;
    return {
      day: i + 1,
      label: shortDate(d.date),
      daily: Math.round(d.usd),
      cumulative: Math.round(total),
      blocked: kpis.people_blocked_by_day[i]?.people_blocked ?? 0,
    };
  });
})();

const DAYS_IN_MONTH = 30;
const lastWeek = daily.slice(-7);
const pace = lastWeek.reduce((s, d) => s + d.daily, 0) / Math.max(lastWeek.length, 1);
// Where the month ends at the last seven days' pace.
export const projectedUsd = kpis.consumed_this_month_usd + pace * (DAYS_IN_MONTH - daily.length);
export const dayOfMonth = Math.min(daily.length + 1, DAYS_IN_MONTH);

export const byProvider = Object.entries(kpis.consumed_by_provider_usd)
  .map(([id, usd]) => ({name: providerNames[id] ?? id, usd, share: Math.round((usd / kpis.consumed_this_month_usd) * 100)}))
  .sort((a, z) => z.usd - a.usd);

export const byModel = Object.entries(kpis.consumed_by_model_usd)
  .map(([id, usd]) => ({name: modelNames[id] ?? id, usd, share: Math.round((usd / kpis.consumed_this_month_usd) * 100)}))
  .sort((a, z) => z.usd - a.usd);

export function topUsers(list: BudgetRow[], n = 6) {
  return [...personSummaries.values()]
    .filter(p => people.get(p.person)?.status !== 'deactivated')
    .sort((a, z) => z.consumed_usd - a.consumed_usd)
    .slice(0, n)
    .map(p => {
      const eff = resolve(p.person, list).budget;
      return {id: p.person, name: people.get(p.person)?.name ?? p.person, consumedUsd: p.consumed_usd, limitUsd: eff?.limitUsd ?? 0, budget: eff?.name ?? ''};
    });
}

const rank = {Blocked: 0, Exceeded: 1, 'Near limit': 2, 'Within budget': 3, 'Applies to no one': 4} as const;
export function atRisk(list: BudgetRow[], n = 7): BudgetRow[] {
  return list
    .filter(b => b.kind !== 'Person' && (b.status === 'Blocked' || b.status === 'Exceeded' || b.status === 'Near limit'))
    .sort((a, z) => rank[a.status] - rank[z.status] || z.consumedPercent - a.consumedPercent)
    .slice(0, n);
}

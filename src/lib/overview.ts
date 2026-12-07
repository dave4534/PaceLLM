// The dashboard's numbers: this month's totals from the mock data, plus whatever the admin changed this session.
import kpisJson from '../../data/summary_kpis.json';
import orgJson from '../../data/org.json';
import groupsSummary from '../../data/summary_groups.json';
import {groups, membersOf, people, personSummaries, shortDate, type BudgetRow} from './data';
import {percent} from './format';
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
  idle_unused_usd: number;
  idle_people: number;
  people_blocked_by_day: {date: string; people_blocked: number}[];
  consumed_by_day_usd: {date: string; usd: number}[];
  tool_default_switch: ToolSwitch;
};
// Claude Code's own default moved from Sonnet to Opus on Nov 24 (Dave, 2026-12-02): nobody had set a company
// default, so the same work now costs a third more per request. `data/generate.py` tells the story.
export type ToolSwitch = {
  source: string;
  from_model: string;
  to_model: string;
  since: string;
  people: number;
  cost_per_request_change_percent: number;
  weekday_usd_before: number;
  extra_usd_since: number;
};

export const kpis = kpisJson as unknown as Kpis;

const providerNames: Record<string, string> = {anthropic: 'Anthropic', openai: 'OpenAI', google: 'Google'};
const modelNames: Record<string, string> = {
  'claude-sonnet-5-5': 'Claude Sonnet 5.5',
  'claude-opus-5-5': 'Claude Opus 5.5',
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
    // Highest percentage first (Dave, 2026-12-01).
    .sort((a, z) => z.consumedPercent - a.consumedPercent || rank[a.status] - rank[z.status])
    .slice(0, n);
}

// ---- Added 2026-11-30: stats row, forecast, budget charts and the Top lists. ----

type MoreKpis = {
  consumed_by_source_usd: Record<string, number>;
  october_by_model_usd: Record<string, number>;
  october_by_source_usd: Record<string, number>;
  over_individual_limits_usd: number;
  october_blocked_requests: number;
  october_unused_individual_allowance_usd: number;
  october_exceeded_usd: number;
  october_idle_unused_usd: number;
};
const more = kpisJson as unknown as MoreKpis;

export const changeVs = (now: number, before: number | undefined) => (before ? Math.round(((now - before) / before) * 100) : null);

// Consumption past a limit: people past their own budget, plus shared pools past theirs.
export function exceeded(list: BudgetRow[]) {
  const pools = list.filter(b => b.type === 'Shared pool' && b.consumedUsd > b.limitUsd);
  const poolsUsd = pools.reduce((s, b) => s + (b.consumedUsd - b.limitUsd), 0);
  return {usd: more.over_individual_limits_usd + poolsUsd, pools: pools.sort((a, z) => z.consumedUsd - z.limitUsd - (a.consumedUsd - a.limitUsd))};
}

// Per-user allowance nobody consumed, out of everyone's allowance.
export const allowanceUsd = [...personSummaries.values()]
  .filter(p => p.status !== 'Deactivated')
  .reduce((s, p) => s + (p.effective_limit_usd ?? 0), 0);

// November so far, then a dashed forecast for December (Dave, 2026-11-30): today is Nov 30, the day before
// every budget resets, so the useful question is how December will go. The forecast takes a normal
// November week (weekdays and weekends apart, from before Thanksgiving week's dip) and adds the growth since October. Cumulative starts again
// at $0 on Dec 1, because budgets are monthly.
// x is a running day number: Nov 1 = 1, Nov 30 = 30, Dec 1 = 31, Dec 31 = 61.
export const DAYS = 61;
// "Now" sits where the solid line ends: the last complete day.
export const NOW_DAY = daily.length;
export const DEC_1 = 31;
const novStart = new Date(Date.UTC(2026, 10, 1));
const weekdayOf = (x: number) => new Date(novStart.getTime() + (x - 1) * 864e5).getUTCDay();
const isWeekend = (x: number) => weekdayOf(x) === 0 || weekdayOf(x) === 6;
export const dayLabel = (x: number) => (x <= 30 ? `Nov ${x}` : `Dec ${x - 30}`);
const normal = daily.filter(d => d.day < 23);
const avg = (rows: typeof daily) => rows.reduce((t, d) => t + d.daily, 0) / Math.max(rows.length, 1);
const novWeekday = avg(normal.filter(d => !isWeekend(d.day)));
const novWeekend = avg(normal.filter(d => isWeekend(d.day)));
// Growth (Dave, 2026-11-30): on normal days November ran well above October, and the forecast keeps that going.
// November's total looks flat only because of Thanksgiving week. October 2026 had 22 weekdays and 9 weekend days.
const octTotal = (groupsSummary as {group: string; consumed_usd_by_month: Record<string, number>}[]).find(g => g.group === 'g_everyone')?.consumed_usd_by_month['2026-10'] ?? 0;
const octWeekday = octTotal / (22 + 9 * (novWeekend / novWeekday));
export const growthPercent = octWeekday > 0 ? Math.round((novWeekday / octWeekday - 1) * 100) : 0;
// The normal week above is from before Nov 24, so it still has Claude Code on Sonnet. From Nov 24 the same
// Claude Code work costs more on Opus, and the forecast adds that (weekends at a quarter, like the data's week).
export const toolSwitch = kpis.tool_default_switch;
export const modelName = (id: string) => modelNames[id] ?? id;
const switchWeekday = toolSwitch.weekday_usd_before * (toolSwitch.cost_per_request_change_percent / 100);
const withGrowth = (base: number, extra: number) => Math.round((base + extra) * (1 + growthPercent / 100));
export const weekdayPaceUsd = withGrowth(novWeekday, switchWeekday);
export const weekendPaceUsd = withGrowth(novWeekend, switchWeekday / 4);
// What a weekday would cost with Claude Code back on Sonnet, for the banner's "Switch to Sonnet".
export const switchWeekdayUsd = weekdayPaceUsd - withGrowth(novWeekday, 0);
export const paceUsd = weekdayPaceUsd;
type SeriesRow = {day: number; label: string; cumulative?: number; daily?: number; forecastCumulative?: number; forecastDaily?: number};
// One continuous line (Dave, 2026-11-30, again 2026-12-01): the dashed forecast picks up exactly where the solid
// line stops and keeps adding up through December. Budgets reset on Dec 1, so the limit line steps up there instead.
export const forecastSeries: SeriesRow[] = (() => {
  const rows: SeriesRow[] = daily.map(d => ({day: d.day, label: d.label, cumulative: d.cumulative, daily: d.daily}));
  const last = rows[rows.length - 1];
  last.forecastCumulative = last.cumulative;
  last.forecastDaily = last.daily;
  let total = last.cumulative ?? 0;
  for (let x = last.day + 1; x <= DAYS; x++) {
    const usdToday = isWeekend(x) ? weekendPaceUsd : weekdayPaceUsd;
    total += usdToday;
    rows.push({day: x, label: dayLabel(x), forecastCumulative: Math.round(total), forecastDaily: usdToday});
  }
  return rows;
})();
// December on its own, against the monthly limit.
export const decemberForecastUsd = forecastSeries.filter(r => r.day >= DEC_1).reduce((t, r) => t + (r.forecastDaily ?? 0), 0);
// What Claude Code on Opus adds to December: each forecast day's extra over the same day on Sonnet,
// rounded to $100 for the banner ("$4,600 more in December").
const switchWeekendUsd = weekendPaceUsd - withGrowth(novWeekend, 0);
export const switchDecemberUsd = Math.round(
  forecastSeries.filter(r => r.day >= DEC_1).reduce((t, r) => t + (isWeekend(r.day) ? switchWeekendUsd : switchWeekdayUsd), 0) / 100,
) * 100;

// Each group or org budget against its limit. Per-user budgets compare everyone's consumption with everyone's allowance.
export type BudgetBar = {id: string; name: string; consumedUsd: number; limitUsd: number; percent: number; unusedUsd: number; overUsd: number; status: BudgetRow['status']; budget: BudgetRow};
export function budgetBars(list: BudgetRow[]): BudgetBar[] {
  const overByBudget = new Map<string, {over: number; unused: number}>();
  for (const p of personSummaries.values()) {
    if (p.status === 'Deactivated' || !p.effective_budget) continue;
    const limit = p.effective_limit_usd ?? 0;
    const row = overByBudget.get(p.effective_budget) ?? {over: 0, unused: 0};
    row.over += Math.max(0, p.consumed_usd - limit);
    row.unused += Math.max(0, limit - p.consumed_usd);
    overByBudget.set(p.effective_budget, row);
  }
  return list
    .filter(b => b.kind !== 'Person' && b.people > 0 && b.status !== 'Applies to no one')
    .map(b => {
      const limitUsd = b.type === 'Shared pool' ? b.limitUsd : b.allowanceUsd;
      const perUser = overByBudget.get(b.id);
      return {
        id: b.id,
        name: b.name,
        consumedUsd: b.consumedUsd,
        limitUsd,
        percent: percent(b.consumedUsd, limitUsd),
        unusedUsd: b.type === 'Shared pool' ? Math.max(0, b.limitUsd - b.consumedUsd) : perUser?.unused ?? Math.max(0, limitUsd - b.consumedUsd),
        overUsd: b.type === 'Shared pool' ? Math.max(0, b.consumedUsd - b.limitUsd) : perUser?.over ?? 0,
        status: b.status,
        budget: b,
      };
    })
    .filter(b => b.limitUsd > 0);
}

// The Top lists: one shape for groups, models and agents.
export type Ranked = {id: string; name: string; detail: string; usd: number; share: number; change: number | null};

export const topGroups: Ranked[] = (groupsSummary as {group: string; name: string; consumed_usd_by_month: Record<string, number>}[])
  .filter(g => g.group !== 'g_everyone' && (g.consumed_usd_by_month['2026-11'] ?? 0) > 0)
  .map(g => {
    const now = g.consumed_usd_by_month['2026-11'];
    const members = membersOf(g.group).length;
    return {
      id: g.group,
      name: g.name,
      detail: `${members.toLocaleString('en-US')} ${members === 1 ? 'person' : 'people'}`,
      usd: now,
      share: Math.round((now / kpis.consumed_this_month_usd) * 100),
      change: changeVs(now, g.consumed_usd_by_month['2026-10']),
    };
  })
  .sort((a, z) => z.usd - a.usd);

const providerOf: Record<string, string> = {
  'claude-sonnet-5-5': 'Anthropic',
  'claude-opus-5-5': 'Anthropic',
  'claude-haiku-5-5': 'Anthropic',
  'gpt-5': 'OpenAI',
  'gpt-5-mini': 'OpenAI',
  'gemini-2-5-pro': 'Google',
  'gemini-2-5-flash': 'Google',
};
export const topModels: Ranked[] = Object.entries(kpis.consumed_by_model_usd)
  .map(([id, usd]) => ({
    id,
    name: modelNames[id] ?? id,
    detail: providerOf[id] ?? '',
    usd,
    share: Math.round((usd / kpis.consumed_this_month_usd) * 100),
    change: changeVs(usd, more.october_by_model_usd[id]),
  }))
  .sort((a, z) => z.usd - a.usd);

type Source = {id: string; name: string; type: string; owner?: {group?: string; person?: string}};
export const topAgents: Ranked[] = (orgJson as unknown as {sources: Source[]}).sources
  .filter(s => s.type === 'agent')
  .map(s => {
    const usd = more.consumed_by_source_usd[s.id] ?? 0;
    const owner = s.owner?.group ? groups.get(s.owner.group)?.name : s.owner?.person ? people.get(s.owner.person)?.name : undefined;
    return {
      id: s.id,
      name: s.name.replace(/ agent$/, ''),
      detail: owner ?? 'No owner',
      usd,
      share: Math.round((usd / kpis.consumed_this_month_usd) * 100),
      change: changeVs(usd, more.october_by_source_usd[s.id]),
    };
  })
  .sort((a, z) => z.usd - a.usd);

// The change vs October on each stat.
export const statChange = {
  blocked: changeVs(kpis.blocked_requests, more.october_blocked_requests),
  unused: changeVs(kpis.idle_unused_usd, more.october_idle_unused_usd),
  exceeded: (nowUsd: number) => changeVs(nowUsd, more.october_exceeded_usd),
};

// Where the line passes the monthly limit. The line keeps adding up from Nov 1, so the limit is a step:
// $40K through Nov 30, then November's total plus another $40K from Dec 1, when budgets reset.
// The forecast is blue up to the day it passes December's limit and red after it (Dave, 2026-12-01).
//
// One recipe for every consumption chart (Dave, 2026-12-01): the company on the Overview, and one budget
// or one person in a side panel. Each one's November is its own; its forecast is the company's forecast
// times its share of the company's consumption (src/lib/forecast.ts), so the shapes and the Pace
// Assistant's numbers always agree. With share 1 and the company's days it is exactly the Overview chart.
export type ConsumptionRow = SeriesRow & {limit: number; forecastUnder?: number; forecastOver?: number};
export type ConsumptionSeries = {
  rows: ConsumptionRow[];
  limitUsd: number;
  crossing: ConsumptionRow | null;
  novPassed: ConsumptionRow | null;
  novEnd: number;
  decLimit: number;
  decemberUsd: number;
};
const cents = (n: number) => Math.round(n * 100) / 100;
export function consumptionSeries(actual: {cumulative: number; daily: number}[], limitUsd: number, share = 1): ConsumptionSeries {
  const exact = share === 1;
  const round = (n: number) => (exact ? Math.round(n) : cents(n));
  const rows: ConsumptionRow[] = actual.map((d, i) => ({day: i + 1, label: dayLabel(i + 1), cumulative: d.cumulative, daily: d.daily, limit: limitUsd}));
  const last = rows[rows.length - 1] ?? {day: 0, cumulative: 0, daily: 0};
  if (rows.length) {
    last.forecastCumulative = last.cumulative;
    last.forecastDaily = last.daily;
  }
  let total = last.cumulative ?? 0;
  for (let x = last.day + 1; x <= DAYS; x++) {
    const today = (forecastSeries.find(r => r.day === x)?.forecastDaily ?? 0) * share;
    total += today;
    rows.push({day: x, label: dayLabel(x), forecastCumulative: round(total), forecastDaily: round(today), limit: limitUsd});
  }
  const novEnd = rows.find(r => r.day === DEC_1 - 1)?.forecastCumulative ?? last.cumulative ?? 0;
  const decLimit = novEnd + limitUsd;
  for (const r of rows) {
    r.limit = r.day < DEC_1 ? limitUsd : decLimit;
    r.forecastUnder = r.forecastCumulative;
  }
  // Passing the limit is judged in whole dollars, as the chart and its text show them ($250 of $250 is not over).
  const at = rows.findIndex(r => r.day >= DEC_1 && Math.round((r.forecastCumulative ?? 0) - novEnd) > limitUsd);
  if (at > 0) {
    for (let i = at - 1; i < rows.length; i++) rows[i].forecastOver = rows[i].forecastCumulative;
    for (let i = at; i < rows.length; i++) rows[i].forecastUnder = undefined;
  }
  const novPassed = rows.find(r => r.cumulative !== undefined && r.cumulative > limitUsd) ?? null;
  const decemberUsd = rows.filter(r => r.day >= DEC_1).reduce((t, r) => t + (r.forecastDaily ?? 0), 0);
  return {rows, limitUsd, crossing: at > 0 ? rows[at] : null, novPassed, novEnd, decLimit, decemberUsd};
}

// A running total by day (Nov 1 first) as the chart's actual days.
export const fromCumulative = (cum: number[]) => cum.slice(0, daily.length).map((c, i) => ({cumulative: c, daily: cents(c - (i ? cum[i - 1] : 0))}));

// The company, for the Overview.
export function limitOverlay(limitUsd: number) {
  return consumptionSeries(daily, limitUsd, 1);
}

// Days from today (the data's as-of day) until budgets reset on Dec 1.
export const daysToReset = Math.max(1, Math.round((Date.UTC(2026, 11, 1) - Date.parse(`${(kpis as unknown as {as_of: string}).as_of}T00:00:00Z`)) / 864e5));
export const resumesIn = `in ${daysToReset} ${daysToReset === 1 ? 'day' : 'days'}`;

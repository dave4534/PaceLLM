// December forecasts for one budget or one person, worked out the same way as the company forecast
// on the Overview (Dave, 2026-12-01). Each budget or person keeps the share of the company's
// consumption they had in November, and the company's December forecast is split by those shares.
// Someone stopped by a Block budget is counted up to the day before it ran out, so the forecast shows
// what they would have consumed, not what the block let through.
import {budgetById, personName, personSummaries, type BudgetRow} from './data';
import {coveredPeople, resolve} from './engine';
import {percent} from './format';
import {DEC_1, consumptionSeries, daily, forecastSeries, fromCumulative, type ConsumptionSeries} from './overview';

const dayOf = (iso: string) => Number(iso.slice(8, 10));
// Shares are measured against Everyone · Shared pool, which counts every request, so the company's own
// card lands exactly on the Overview's December forecast.
const everyoneDaily = budgetById.get('b_everyone_shared')?.daily ?? [];
const cumulativeAt = (day: number) => {
  const i = Math.min(Math.max(day, 1), daily.length) - 1;
  return everyoneDaily[i] ?? daily[i].cumulative;
};

// The company's December, running total by day: index 0 is Dec 1.
export const companyDecember: number[] = (() => {
  let total = 0;
  return forecastSeries.filter(r => r.day >= DEC_1).map(r => (total += r.forecastDaily ?? 0));
})();
const companyDecemberTotal = companyDecember[companyDecember.length - 1];

// A round limit just above an amount: $13,755 becomes $14,000, $172 becomes $175.
export function niceCeil(n: number): number {
  if (n <= 0) return 0;
  const step = Math.max(5, Math.pow(10, Math.floor(Math.log10(n)) - 1) * 5);
  return Math.ceil(n / step) * step;
}

export type BudgetForecast = {
  id: string;
  name: string;
  forecastUsd: number;
  limitUsd: number;
  percent: number;
  // Running total for each day of December, Dec 1 first.
  series: {day: number; usd: number}[];
  // The day of December it passes its limit, or null.
  runsOutDay: number | null;
};

// A budget's share of the company's consumption, up to the day before a Block stopped it.
export function budgetShare(b: BudgetRow): number {
  const stoppedOn = b.ranOutOn && b.action === 'Block' ? dayOf(b.ranOutOn) - 1 : daily.length;
  const day = Math.max(1, Math.min(stoppedOn, b.daily.length || daily.length));
  const through = b.daily[day - 1] ?? b.consumedUsd;
  return through / cumulativeAt(day);
}

export function budgetDecember(b: BudgetRow): BudgetForecast {
  const share = budgetShare(b);
  const series = companyDecember.map((c, i) => ({day: i + 1, usd: Math.round(c * share)}));
  const limitUsd = b.type === 'Shared pool' ? b.limitUsd : b.allowanceUsd;
  const forecastUsd = series[series.length - 1].usd;
  return {
    id: b.id,
    name: b.name,
    forecastUsd,
    limitUsd,
    percent: percent(forecastUsd, limitUsd),
    series,
    runsOutDay: limitUsd > 0 ? (series.find(p => p.usd > limitUsd)?.day ?? null) : null,
  };
}

export type PersonForecast = {id: string; name: string; forecastUsd: number; limitUsd: number; percent: number};

// A person's share of the company's consumption, up to the day before a Block stopped them.
export function personShare(id: string, list: BudgetRow[]): number {
  const s = personSummaries.get(id);
  let day = daily.length;
  const blocker = s?.blocks_first ? (list.find(b => b.id === s.blocks_first) ?? budgetById.get(s.blocks_first)) : undefined;
  if (s?.status === 'Blocked' && blocker?.ranOutOn) day = dayOf(blocker.ranOutOn) - 1;
  return (s?.consumed_usd ?? 0) / cumulativeAt(day);
}

export function personDecember(id: string, list: BudgetRow[]): PersonForecast {
  const limitUsd = resolve(id, list).budget?.limitUsd ?? 0;
  const share = personShare(id, list);
  const forecastUsd = Math.round(share * companyDecemberTotal);
  return {id, name: personName(id), forecastUsd, limitUsd, percent: percent(forecastUsd, limitUsd)};
}

// What to set a budget to for December. Shared: the forecast plus a little room.
// Per user: a limit that covers nine in ten of the people it applies to.
export type LimitAdvice = {
  id: string;
  name: string;
  type: BudgetRow['type'];
  limitUsd: number;
  forecastUsd: number;
  suggestedUsd: number;
  people: number;
  overNow: number;
  overSuggested: number;
};

export function limitAdvice(b: BudgetRow, list: BudgetRow[]): LimitAdvice {
  if (b.type === 'Shared pool') {
    const f = budgetDecember(b);
    return {id: b.id, name: b.name, type: b.type, limitUsd: b.limitUsd, forecastUsd: f.forecastUsd, suggestedUsd: niceCeil(f.forecastUsd * 1.05), people: b.people, overNow: 0, overSuggested: 0};
  }
  const own = coveredPeople(b).filter(id => resolve(id, list).budget?.id === b.id);
  const each = own.map(id => personDecember(id, list).forecastUsd).sort((a, z) => a - z);
  const p90 = each.length ? each[Math.min(each.length - 1, Math.floor(each.length * 0.9))] : 0;
  const suggestedUsd = Math.max(niceCeil(p90), b.limitUsd);
  return {
    id: b.id,
    name: b.name,
    type: b.type,
    limitUsd: b.limitUsd,
    forecastUsd: p90,
    suggestedUsd,
    people: own.length,
    overNow: each.filter(v => v > b.limitUsd).length,
    overSuggested: each.filter(v => v > suggestedUsd).length,
  };
}

// The side panel's consumption chart: November so far, then the dashed forecast, against the limit.
export function budgetConsumption(b: BudgetRow): ConsumptionSeries {
  const limitUsd = b.type === 'Shared pool' ? b.limitUsd : b.allowanceUsd;
  return consumptionSeries(fromCumulative(b.daily), limitUsd, budgetShare(b));
}

export function personConsumption(id: string, list: BudgetRow[]): ConsumptionSeries {
  const limitUsd = resolve(id, list).budget?.limitUsd ?? 0;
  return consumptionSeries(fromCumulative(personSummaries.get(id)?.daily_cumulative_usd ?? []), limitUsd, personShare(id, list));
}

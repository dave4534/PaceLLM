// What the budget agent suggests for each request it could not decide alone (Dave, 2026-12-01).
// Shown on Needs review beside the reason and why Alex has to decide. Every number comes from the
// same data and forecast the rest of the product shows, and scripts/check-consistency.ts checks it.
import {budgetById, budgets, firstName, personSummaries, shortDate, type BudgetRow, type Request} from './data';
import {budgetDecember, limitAdvice} from './forecast';
import {percent, usd} from './format';

export const RECOMMENDATION_MAX_WORDS = 10;

// pick: the agent's choice in two or three words, for the Agent suggests column on Needs review.
export type Recommendation = {decision: 'approve' | 'decline'; text: string; pick: string};

const row = (id: string | undefined, list: BudgetRow[]) => (id ? list.find(b => b.id === id) : undefined);

export function recommend(r: Request, list: BudgetRow[] = budgets): Recommendation {
  const raw = r as Request & {budget?: string | null; to?: string | null};
  const giftTo = r.type === 'transfer' ? raw.to : null;

  // A lasting raise: compare the raised limit with December's forecast.
  if (r.type === 'raise_budget') {
    const b = row(raw.budget ?? undefined, list);
    if (b) {
      const f = budgetDecember(b).forecastUsd;
      const raised = b.limitUsd + r.amount_usd;
      return f > raised
        ? {decision: 'approve', pick: 'Approve', text: `Approve. December's forecast is ${usd(f)}, above ${usd(raised)} too.`}
        : {decision: 'approve', pick: 'Approve', text: `Approve. ${usd(raised)} covers December's forecast of ${usd(f)}.`};
    }
  }
  // A new budget for a team whose agent nothing can stop.
  if (r.type === 'new_budget') {
    return {decision: 'approve', pick: 'Approve with Block', text: 'Approve with Block, so the triage agent can be stopped.'};
  }
  // More for a shared pool that already ran out.
  if (r.type === 'more_for_group') {
    const b = row(raw.budget ?? undefined, list);
    if (b?.status === 'Blocked') return {decision: 'approve', pick: 'Approve', text: `Approve. ${b.people} people are blocked until Dec 1.`};
  }
  // A transfer or a personal request: how much of their own limit has the person consumed?
  const who = giftTo ?? r.requester;
  const s = personSummaries.get(who);
  if (s?.effective_limit_usd) {
    const used = percent(s.consumed_usd, s.effective_limit_usd);
    // Asking for more while barely using what they have.
    if (used < 50) {
      const of = s.why === 'hard_cap' ? 'their cap' : 'their limit';
      return {decision: 'decline', pick: 'Decline', text: `Decline. ${firstName(who)} has consumed only ${used}% of ${of}.`};
    }
    // More on their own budget won't help while a shared pool still blocks them.
    const sharedBlock = (s.blocking_budgets ?? []).map(id => budgetById.get(id)).find(b => b?.type === 'Shared pool');
    if (sharedBlock) {
      return {decision: 'approve', pick: 'Raise both budgets', text: `Raise ${sharedBlock.name} too, or ${firstName(who)} stays blocked.`};
    }
    return {decision: 'approve', pick: 'Approve', text: `Approve. ${firstName(who)}'s manager agreed, and it ends Dec 1.`};
  }
  return {decision: 'approve', pick: 'Approve', text: 'Approve. It fits how this budget was used.'};
}

// What waiting on a request costs, as a short chip on Needs review (Dave, 2026-12-01). It reads the same
// statuses the Active list and the side panels show, so a "blocked" here is blocked there too.
export type Impact = {level: 'info' | 'warning' | 'critical'; label: string};

export function impactOf(r: Request, list: BudgetRow[] = budgets): Impact {
  const raw = r as Request & {budget?: string | null; to?: string | null};
  if (r.type === 'new_budget') return {level: 'warning', label: 'Agent has no limit'};
  const b = row(raw.budget ?? undefined, list);
  if (b) {
    if (b.status === 'Blocked') return {level: 'critical', label: `${b.people} people blocked`};
    if (b.status === 'Exceeded') return {level: 'critical', label: 'Over its limit'};
    if (b.status === 'Near limit') return {level: 'warning', label: 'Near its limit'};
    return {level: 'info', label: 'No one blocked'};
  }
  const s = personSummaries.get(r.type === 'transfer' && raw.to ? raw.to : r.requester);
  if (s?.status === 'Blocked') return {level: 'critical', label: '1 person blocked'};
  if (s?.status === 'Exceeded') return {level: 'critical', label: 'Over their limit'};
  if (s?.status === 'Near limit') return {level: 'warning', label: 'Near their limit'};
  return {level: 'info', label: 'No one blocked'};
}

// ---- Side panel suggestion (Dave, 2026-12-01) ----
// A shared pool that is blocked, past its limit or near it, and whose December forecast needs more,
// gets an inline alert at the top of its side panel: what is wrong, the limit to set, and two actions.
// The limit is the same one Pace Assistant's "what to set it to" forecast suggests (limitAdvice).
export const SIGN_OFF_ABOVE = 1000; // raising by more than this a month needs finance sign-off

export type LimitSuggestion = {
  level: 'critical' | 'warning';
  text: string;
  suggestedUsd: number;
  needsSignOff: boolean;
  action: string; // the button: "Raise to $6,000", or "Request $25,000" when finance must sign off
};

export function limitSuggestion(b: BudgetRow, list: BudgetRow[] = budgets): LimitSuggestion | null {
  if (b.type !== 'Shared pool' || !['Blocked', 'Exceeded', 'Near limit'].includes(b.status)) return null;
  const advice = limitAdvice(b, list);
  if (advice.suggestedUsd <= b.limitUsd) return null;
  const f = usd(advice.forecastUsd);
  const text =
    b.status === 'Blocked'
      ? `Ran out${b.ranOutOn ? ` ${shortDate(b.ranOutOn)}` : ''}. December's forecast is ${f}.`
      : b.status === 'Exceeded'
        ? `At ${b.consumedPercent}% on Monitor. December's forecast is ${f}.`
        : `At ${b.consumedPercent}%. December's forecast is ${f}.`;
  const needsSignOff = advice.suggestedUsd - b.limitUsd > SIGN_OFF_ABOVE;
  return {
    level: b.status === 'Near limit' ? 'warning' : 'critical',
    text,
    suggestedUsd: advice.suggestedUsd,
    needsSignOff,
    action: `${needsSignOff ? 'Request' : 'Raise to'} ${usd(advice.suggestedUsd)}`,
  };
}

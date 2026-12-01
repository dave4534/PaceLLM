// What the budget agent suggests for each request it could not decide alone (Dave, 2026-12-01).
// Shown on Needs review beside the reason and why Alex has to decide. Every number comes from the
// same data and forecast the rest of the product shows, and scripts/check-consistency.ts checks it.
import {budgetById, budgets, firstName, personSummaries, type BudgetRow, type Request} from './data';
import {budgetDecember} from './forecast';
import {percent, usd} from './format';

export const RECOMMENDATION_MAX_WORDS = 10;

export type Recommendation = {decision: 'approve' | 'decline'; text: string};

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
        ? {decision: 'approve', text: `Approve. December's forecast is ${usd(f)}, above ${usd(raised)} too.`}
        : {decision: 'approve', text: `Approve. ${usd(raised)} covers December's forecast of ${usd(f)}.`};
    }
  }
  // A new budget for a team whose agent nothing can stop.
  if (r.type === 'new_budget') {
    return {decision: 'approve', text: 'Approve with Block, so the triage agent can be stopped.'};
  }
  // More for a shared pool that already ran out.
  if (r.type === 'more_for_group') {
    const b = row(raw.budget ?? undefined, list);
    if (b?.status === 'Blocked') return {decision: 'approve', text: `Approve. ${b.people} people are blocked until Dec 1.`};
  }
  // A transfer or a personal request: how much of their own limit has the person consumed?
  const who = giftTo ?? r.requester;
  const s = personSummaries.get(who);
  if (s?.effective_limit_usd) {
    const used = percent(s.consumed_usd, s.effective_limit_usd);
    // Asking for more while barely using what they have.
    if (used < 50) {
      const of = s.why === 'hard_cap' ? 'their cap' : 'their limit';
      return {decision: 'decline', text: `Decline. ${firstName(who)} has consumed only ${used}% of ${of}.`};
    }
    // More on their own budget won't help while a shared budget still blocks them.
    const sharedBlock = (s.blocking_budgets ?? []).map(id => budgetById.get(id)).find(b => b?.type === 'Shared');
    if (sharedBlock) {
      return {decision: 'approve', text: `Raise ${sharedBlock.name} too, or ${firstName(who)} stays blocked.`};
    }
    return {decision: 'approve', text: `Approve. ${firstName(who)}'s manager agreed, and it ends Dec 1.`};
  }
  return {decision: 'approve', text: 'Approve. It fits how this budget was used.'};
}

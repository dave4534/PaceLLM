import {firstName, type BudgetRow} from './data';
import type {PersonView} from './engine';
import {poss, tokens, usd} from './format';

// Language guidelines, decision 22: the winning limit first, then one plain reason.
export function explain(id: string, s: PersonView, eff: BudgetRow): string {
  const who = firstName(id);
  const amount = `${usd(eff.limitUsd)} (≈ ${tokens(eff.limitUsd)} tokens)`;
  const losing = s.replaced.map(r => usd(r.limitUsd)).join(', ');
  const groupName = eff.appliesTo;
  let first: string;
  switch (s.why) {
    case 'override':
      first = `${who}'s personal limit of ${amount} applies. It was set just for ${who}, so it takes priority over all group limits${losing ? ` (${losing})` : ''}.`;
      break;
    case 'hard_cap':
      first = `${poss(groupName)} hard cap of ${amount} applies. A hard cap takes priority over every other group limit${losing ? ` (${losing})` : ''}.`;
      break;
    case 'highest_group':
      first = `${poss(groupName)} limit of ${amount} applies. It's the highest of ${who}'s group limits${losing ? ` (${losing})` : ''}.`;
      break;
    default:
      first = `The org default of ${amount} applies. None of ${who}'s groups has its own limit.`;
  }
  const shared = s.shared;
  const also = shared.length
    ? ` ${who} also shares ${shared.map(b => `${usd(b.limitUsd)} with ${b.appliesTo}`).join(' and ')}.`
    : '';
  return first + also;
}

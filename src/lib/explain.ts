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
  const stuck = unusableLeft(id, s, eff);
  return first + also + (stuck ? ` ${stuck}` : '');
}

// Where the effective budget comes from, in one line under its amount (Dave, 2026-12-08), for example
// "From Platform squad · Per-user limit, the highest of Maya's 3 group limits". The group name is the same one
// the Users & groups table shows under the amount (userRows), so the two always agree.
export function limitSource(id: string, s: PersonView, eff: BudgetRow): string {
  const who = firstName(id);
  const groupLimits = [eff, ...s.replaced].filter(b => b.source === 'group' && !b.hardCap).length;
  const caps = [eff, ...s.replaced].filter(b => b.source === 'group' && b.hardCap).length;
  switch (s.why) {
    case 'override':
      return `From ${poss(who)} override · Set just for ${who}, so it wins over group limits`;
    case 'hard_cap':
      return `From ${eff.appliesTo} · Hard cap, ${caps > 1 ? `the lowest of ${poss(who)} ${caps} hard caps` : 'so it wins over group limits'}`;
    case 'highest_group':
      return `From ${eff.appliesTo} · Per-user limit, ${groupLimits > 1 ? `the highest of ${poss(who)} ${groupLimits} group limits` : `${poss(who)} only group limit`}`;
    default:
      return `From the org default · None of ${poss(who)} groups has a limit`;
  }
}

// Money left on the per-user limit that a shared pool stops the person from using (Dave, 2026-12-08:
// "$28 left" next to "Blocked" read as a contradiction). Null when nothing is left, or when nothing else blocks.
export function unusableLeft(id: string, s: PersonView, eff: BudgetRow): string | null {
  const left = Math.max(eff.limitUsd - s.consumedUsd, 0);
  const pools = s.blocking.filter(b => b.id !== eff.id);
  // Same rule as leftToSpend(): only a pool that blocks takes the money away.
  if (!left || !pools.length || s.blocking.some(b => b.id === eff.id)) return null;
  const names = pools.map(b => `${poss(b.appliesTo)} shared pool`).join(' and ');
  return `${usd(left)} left on ${poss(firstName(id))} per-user limit, unusable while ${names} ${pools.length > 1 ? 'are' : 'is'} used up.`;
}

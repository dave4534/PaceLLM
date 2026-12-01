import kpisJson from '../../data/summary_kpis.json';

// Number and date formats from language guidelines, decision 28.
export function usd(n: number): string {
  return '$' + Math.round(n).toLocaleString('en-US');
}

export function compactUsd(n: number): string {
  if (n >= 10000) return '$' + (Math.round(n / 100) / 10).toLocaleString('en-US') + 'K';
  return usd(n);
}

export function percent(consumed: number, limit: number): number {
  if (limit <= 0) return 0;
  // Floored, as in data/generate.py: a bar shows 80% only once it is really at 80%, so its colour,
  // its number and its status always agree.
  return Math.floor((consumed / limit) * 100 + 1e-9);
}

// Estimated tokens for a dollar amount, at November's blended price from the mock data
// (every token counted in usage_daily, over every dollar), so "$50 ≈ 20M tokens" ties to the data.
export const TOKENS_PER_USD = kpisJson.tokens_this_month / kpisJson.consumed_this_month_usd;
export function tokens(usdAmount: number): string {
  const n = usdAmount * TOKENS_PER_USD;
  const short = (v: number) => (Math.round(v * 10) / 10).toString();
  if (n >= 1e9) return short(n / 1e9) + 'B';
  if (n >= 1e6) return short(n / 1e6) + 'M';
  if (n >= 1e3) return short(n / 1e3) + 'K';
  return Math.round(n).toString();
}

// "Design's", but "Contractors'".
export function poss(name: string): string {
  return name.endsWith('s') ? `${name}'` : `${name}'s`;
}

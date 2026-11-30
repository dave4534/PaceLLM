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
  return Math.round((consumed / limit) * 100);
}

// Estimated tokens for a dollar amount, from one blended mock price (about 12.4K tokens per dollar).
export function tokens(usdAmount: number): string {
  const n = usdAmount * 12400;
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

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

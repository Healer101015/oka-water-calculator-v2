/** Presentation formatters. Rounding happens here, never inside the engine. */

export function money(v: number, decimals = 2): string {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function money0(v: number): string {
  return money(v, 0);
}

/** Fraction (0.025) -> "2.50%". */
export function pct(fraction: number, decimals = 2): string {
  if (!Number.isFinite(fraction)) return '—';
  return `${(fraction * 100).toFixed(decimals)}%`;
}

/** Already-a-percentage (2.5) -> "2.5%". */
export function pctValue(v: number, decimals = 1): string {
  if (!Number.isFinite(v)) return '—';
  return `${v.toFixed(decimals)}%`;
}

export function num(v: number, decimals = 0): string {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString('en-US', { maximumFractionDigits: decimals });
}

export function gallons(v: number): string {
  return `${num(v)} gal`;
}

export function ratio(v: number | null, decimals = 2): string {
  if (v === null || !Number.isFinite(v)) return '—';
  return v.toFixed(decimals);
}

/**
 * Chart theme tokens (light surface). Values come from the dataviz reference
 * palette (validated categorical order + chrome inks). Color follows the
 * entity: Current is always blue, What-If always aqua, revenue-need always
 * orange, etc. Tier ramps are ordinal aqua, light -> dark.
 */
import {
  ArcElement,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
} from 'chart.js';

Chart.register(
  ArcElement,
  BarElement,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
  Filler,
);

export const INK = {
  surface: '#fcfcfb',
  primary: '#0b0b0b',
  secondary: '#52514e',
  muted: '#898781',
  grid: '#e1e0d9',
  baseline: '#c3c2b7',
};

/** Entity color assignments (fixed, never cycled). */
export const SERIES = {
  current: '#2a78d6', // blue — current structure
  whatIf: '#1baf7a', // aqua — what-if structure
  baseRate: '#2a78d6', // blue — base rate component
  addonFee: '#eda100', // yellow — add-on fee component
  revenue: '#2a78d6', // blue — projected revenue
  revenueNeed: '#eb6834', // orange — revenue need
  reserves: '#1baf7a', // aqua — reserve balance
  debtService: '#4a3aa7', // violet — debt service
  povertyLine: '#e87ba4', // magenta — poverty-income affordability
  thresholdLine: '#d03b3b', // status critical — guideline/limit reference
};

/** Ordinal aqua ramp for tiers (tier 1 lightest). Extra tiers reuse the darkest step. */
const TIER_RAMP = ['#a8e2cc', '#6fcfad', '#33bb8c', '#1baf7a', '#128a5f', '#0d6f4c', '#08553a', '#053f2b'];

export function tierColor(index: number): string {
  return TIER_RAMP[Math.min(index, TIER_RAMP.length - 1)];
}

Chart.defaults.font.family = 'system-ui, -apple-system, "Segoe UI", sans-serif';
Chart.defaults.color = INK.secondary;
Chart.defaults.borderColor = INK.grid;
Chart.defaults.plugins.legend.labels.boxWidth = 12;
Chart.defaults.plugins.legend.labels.boxHeight = 12;

export const GRID_OPTS = { color: INK.grid, tickColor: INK.baseline };

export function moneyTick(value: unknown): string {
  const n = Number(value);
  if (Math.abs(n) >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (Math.abs(n) >= 1_000) return `$${(n / 1_000).toFixed(0)}k`;
  return `$${n}`;
}

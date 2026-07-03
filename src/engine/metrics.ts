/**
 * Sustainability metrics: operating ratio, debt service coverage ratio,
 * reserve adequacy, and cost-recovery banding.
 */
import type { CostRecoveryLabel, SustainabilityMetrics } from './schema/results';

export interface MetricsInput {
  totalRevenue: number;
  operatingCost: number;
  totalDebtService: number;
  netRevenueNeed: number;
  reserveBalance: number;
  reserveTarget: number;
  /** Is the reserve balance at/above the straight-line path to the target? */
  onTrackForTargetYear: boolean;
  targets?: { operatingRatio: number; dscr: number };
}

export const DEFAULT_METRIC_TARGETS = { operatingRatio: 1.25, dscr: 1.2 };

export function costRecoveryLabel(pct: number): CostRecoveryLabel {
  if (pct >= 100) return 'full';
  if (pct >= 90) return 'near';
  if (pct >= 80) return 'partial';
  return 'gap';
}

export function computeMetrics(input: MetricsInput): SustainabilityMetrics {
  const targets = input.targets ?? DEFAULT_METRIC_TARGETS;
  const expenses = input.operatingCost + input.totalDebtService;
  const operatingRatio = expenses > 0 ? input.totalRevenue / expenses : input.totalRevenue > 0 ? Infinity : 0;

  const dscr =
    input.totalDebtService > 0
      ? (input.totalRevenue - input.operatingCost) / input.totalDebtService
      : null;

  let costRecoveryPct: number;
  if (input.netRevenueNeed > 0) {
    costRecoveryPct = (input.totalRevenue / input.netRevenueNeed) * 100;
  } else {
    costRecoveryPct = input.totalRevenue > 0 ? 100 : 0;
  }

  return {
    operatingRatio,
    operatingRatioTarget: targets.operatingRatio,
    dscr,
    dscrTarget: targets.dscr,
    reserveAdequacy: {
      balance: input.reserveBalance,
      target: input.reserveTarget,
      pctOfTarget: input.reserveTarget > 0 ? input.reserveBalance / input.reserveTarget : 1,
      onTrackForTargetYear: input.onTrackForTargetYear,
    },
    costRecoveryPct,
    costRecoveryLabel: costRecoveryLabel(costRecoveryPct),
  };
}

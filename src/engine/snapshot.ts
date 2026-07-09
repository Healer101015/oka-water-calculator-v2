/**
 * Single-year scenario snapshot: price one rate structure, compare revenue to
 * need, and assess affordability/sustainability. Snapshots are stated in
 * today's dollars (no inflation), matching the old What-If comparison view.
 */
import type { CommunityProfile, RateStructure } from './schema/profile';
import type { BillComparisonRow, ScenarioResult } from './schema/results';
import { assessAffordability, categorizeAffordability, type AffordabilityThresholds, DEFAULT_AFFORDABILITY_THRESHOLDS } from './affordability';
import { computeBill } from './billing';
import { computeMetrics } from './metrics';
import { revenueNeedForYear } from './needs';
import { computeRevenue, effectiveRatesForClass, representativeClass, typicalUsage } from './revenue';
import { assessWaterLoss } from './waterLoss';
import { type Tracer, noTrace } from './trace';

export function affordabilityThresholdsFor(profile: CommunityProfile): AffordabilityThresholds {
  const pct = profile.advisorSettings?.epaThresholdPct;
  if (pct === undefined) return DEFAULT_AFFORDABILITY_THRESHOLDS;
  return { affordable: DEFAULT_AFFORDABILITY_THRESHOLDS.affordable, moderate: pct / 100 };
}

export function computeSnapshot(
  profile: CommunityProfile,
  rates: RateStructure,
  analysisYear: number,
  tracer: Tracer = noTrace,
): ScenarioResult {
  const thresholds = affordabilityThresholdsFor(profile);
  const revenue = computeRevenue(profile.customerClasses, rates);
  const need = revenueNeedForYear(profile, analysisYear, { inflate: false }, tracer);
  const gap = revenue.split.total - need.net;

  const repClass = representativeClass(profile.customerClasses);
  const repRates = effectiveRatesForClass(rates, repClass);
  const representativeBill = computeBill(typicalUsage(repClass), repRates, tracer);
  const affordability = assessAffordability(representativeBill.total, profile.demographics, thresholds, tracer);

  const reserves = profile.financial.reserves;
  const metrics = computeMetrics({
    totalRevenue: revenue.split.total,
    operatingCost: need.operatingCost,
    totalDebtService: need.totalDebtService,
    netRevenueNeed: need.net,
    reserveBalance: reserves.startingBalance,
    reserveTarget: reserves.target,
    onTrackForTargetYear: reserves.target <= 0 || reserves.startingBalance >= reserves.target,
    targets: profile.advisorSettings?.targets,
  });

  const waterLoss = assessWaterLoss(
    profile.system.waterLossPct,
    revenue.billedGal,
    revenue.split.total,
    tracer,
  );

  const monthlyMHI = profile.demographics.medianHouseholdIncome / 12;
  const billComparison: BillComparisonRow[] = profile.system.compareUsageLevels.map((usage) => {
    const bill = computeBill(usage, repRates).total;
    const pctOfMHI = monthlyMHI > 0 ? bill / monthlyMHI : 0;
    return { usage, bill, pctOfMHI, category: categorizeAffordability(pctOfMHI, thresholds) };
  });

  return {
    analysisYear,
    perClass: revenue.perClass,
    representativeBill,
    revenue: revenue.split,
    revenueNeed: need,
    gap,
    affordability,
    metrics,
    waterLoss,
    billComparison,
    trace: tracer.enabled ? tracer.nodes : undefined,
  };
}

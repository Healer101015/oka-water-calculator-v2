/**
 * Engine facade. The UI (and any other consumer) should import from here.
 *
 * Pure TypeScript: no React, no DOM, no Date.now(). Deterministic for a given
 * profile.
 */
import type { CommunityProfile } from './schema/profile';
import { AdvisorSettingsSchema, DEFAULT_ADVISOR_SETTINGS } from './schema/profile';
import type {
  AdvisorResult,
  KeyMetricDelta,
  ScenarioComparison,
  ScenarioResult,
} from './schema/results';
import { deriveIdealRates } from './advisor/idealRates';
import { planTransition } from './advisor/transition';
import { buildRecommendations } from './advisor/narrative';
import { computeSnapshot } from './snapshot';
import { project, whatIfRatePlan } from './projection';
import { createTracer } from './trace';

export interface EvaluateOptions {
  /** Collect calculation traces for Show Math mode. */
  trace?: boolean;
}

function buildDeltas(current: ScenarioResult, whatIf: ScenarioResult): KeyMetricDelta[] {
  const rows: Array<[string, string, number, number, KeyMetricDelta['format'], boolean | null]> = [
    ['avgBill', 'Average monthly bill', current.representativeBill.total, whatIf.representativeBill.total, 'currency', null],
    ['pctOfMHI', 'Bill as % of MHI', current.affordability.pctOfMHI * 100, whatIf.affordability.pctOfMHI * 100, 'percent', false],
    ['povertyPct', 'Bill as % of poverty income', current.affordability.povertyPctOfIncome * 100, whatIf.affordability.povertyPctOfIncome * 100, 'percent', false],
    ['annualRevenue', 'Annual revenue', current.revenue.total, whatIf.revenue.total, 'currency', true],
    ['revenueNeed', 'Annual revenue need', current.revenueNeed.net, whatIf.revenueNeed.net, 'currency', null],
    ['gap', 'Revenue surplus / (gap)', current.gap, whatIf.gap, 'currency', true],
    ['costRecovery', 'Cost recovery %', current.metrics.costRecoveryPct, whatIf.metrics.costRecoveryPct, 'percent', true],
    ['operatingRatio', 'Operating ratio', current.metrics.operatingRatio, whatIf.metrics.operatingRatio, 'ratio', true],
    ['dscr', 'Debt service coverage', current.metrics.dscr ?? 0, whatIf.metrics.dscr ?? 0, 'ratio', true],
    ['waterLossValue', 'Water loss (revenue value)', current.waterLoss.retailValueOfLoss, whatIf.waterLoss.retailValueOfLoss, 'currency', false],
  ];
  return rows.map(([key, label, cur, wi, format, higherIsBetter]) => ({
    key,
    label,
    current: cur,
    whatIf: wi,
    delta: wi - cur,
    format,
    higherIsBetter,
  }));
}

/** Evaluate the What-If comparison: current vs what-if snapshots + projection. */
export function evaluate(profile: CommunityProfile, options: EvaluateOptions = {}): ScenarioComparison {
  const currentTracer = createTracer(options.trace ?? false);
  const whatIfTracer = createTracer(options.trace ?? false);

  const current = computeSnapshot(profile, profile.rates.current, 0, currentTracer);
  const whatIf = computeSnapshot(profile, profile.rates.whatIf, 1, whatIfTracer);
  const projection = project(profile, whatIfRatePlan(profile));

  return { current, whatIf, deltas: buildDeltas(current, whatIf), projection };
}

/** Run the Financial Advisor: ideal target rates + guarded transition plan. */
export function advise(profile: CommunityProfile): AdvisorResult {
  const settings = profile.advisorSettings
    ? AdvisorSettingsSchema.parse(profile.advisorSettings)
    : DEFAULT_ADVISOR_SETTINGS;

  const ideal = deriveIdealRates(profile, settings);
  const { transition, constraintsHit } = planTransition(profile, settings, ideal.rates);
  const allConstraints = [...new Set([...ideal.constraintsHit, ...constraintsHit])];

  return {
    idealRates: ideal.rates,
    transition,
    recommendations: buildRecommendations(profile, ideal.rates, transition, allConstraints),
    constraintsHit: allConstraints,
  };
}

// Re-exports for consumers.
export * from './schema/profile';
export * from './schema/results';
export { computeBill, billTotal } from './billing';
export { computeRevenue, effectiveRatesForClass, representativeClass, typicalUsage, normalizedDistribution, MONTHS_PER_YEAR } from './revenue';
export { annualLoanPayment, debtServiceForYear } from './debt';
export { straightLineFunding, sinkingFundFunding, annualInfrastructureFunding } from './infrastructure';
export { assessAffordability, categorizeAffordability, categorizePoverty, DEFAULT_AFFORDABILITY_THRESHOLDS } from './affordability';
export { computeMetrics, costRecoveryLabel } from './metrics';
export { assessWaterLoss } from './waterLoss';
export { revenueNeedForYear, grantsForYear, budgetChangesForYear } from './needs';
export { computeSnapshot } from './snapshot';
export { project, whatIfRatePlan } from './projection';
export type { RatePlan } from './projection';
export { deriveIdealRates, roundToCurrency } from './advisor/idealRates';
export { planTransition } from './advisor/transition';
export { createTracer } from './trace';
export type { Tracer } from './trace';
export { migrateProfile, ProfileMigrationError, CURRENT_SCHEMA_VERSION } from './migrate/versions';
export { fromLegacyCsv, LegacyCsvError } from './migrate/fromLegacyCsv';
export { fromLegacyState, convertLegacyTiers } from './migrate/fromLegacyState';
export type { LegacyState, LegacyTier } from './migrate/fromLegacyState';

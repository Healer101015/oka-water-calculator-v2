/**
 * Affordability assessment: water bill as a share of median household income
 * (EPA-style guidance), optional combined-utilities view, and poverty-level
 * burden.
 */
import type { Demographics } from './schema/profile';
import type { AffordabilityCategory, AffordabilityResult, PovertyCategory } from './schema/results';
import { type Tracer, noTrace } from './trace';

export interface AffordabilityThresholds {
  /** Fraction of MHI at or below which the bill is 'affordable' (default 1.5%). */
  affordable: number;
  /** Fraction of MHI at or below which the bill is 'moderate' (default 2.5%, EPA). */
  moderate: number;
}

export const DEFAULT_AFFORDABILITY_THRESHOLDS: AffordabilityThresholds = {
  affordable: 0.015,
  moderate: 0.025,
};

export const POVERTY_THRESHOLDS = { moderate: 0.03, high: 0.05 };

export function categorizeAffordability(
  pctOfMHI: number,
  thresholds: AffordabilityThresholds = DEFAULT_AFFORDABILITY_THRESHOLDS,
): AffordabilityCategory {
  if (pctOfMHI <= thresholds.affordable) return 'affordable';
  if (pctOfMHI <= thresholds.moderate) return 'moderate';
  return 'burdensome';
}

export function categorizePoverty(pctOfIncome: number): PovertyCategory {
  if (pctOfIncome > POVERTY_THRESHOLDS.high) return 'high';
  if (pctOfIncome > POVERTY_THRESHOLDS.moderate) return 'moderate';
  return 'affordable';
}

export function assessAffordability(
  monthlyBill: number,
  demographics: Demographics,
  thresholds: AffordabilityThresholds = DEFAULT_AFFORDABILITY_THRESHOLDS,
  tracer: Tracer = noTrace,
): AffordabilityResult {
  const monthlyMHI = demographics.medianHouseholdIncome / 12;
  const pctOfMHI = monthlyMHI > 0 ? monthlyBill / monthlyMHI : 0;

  const monthlyPovertyIncome = demographics.povertyIncomeThreshold / 12;
  const povertyPctOfIncome = monthlyPovertyIncome > 0 ? monthlyBill / monthlyPovertyIncome : 0;

  const result: AffordabilityResult = {
    monthlyBill,
    pctOfMHI,
    category: categorizeAffordability(pctOfMHI, thresholds),
    povertyPctOfIncome,
    povertyCategory: categorizePoverty(povertyPctOfIncome),
  };

  if (demographics.otherMonthlyUtilityBill !== undefined) {
    const totalUtilityBill = monthlyBill + demographics.otherMonthlyUtilityBill;
    const combinedPct = monthlyMHI > 0 ? totalUtilityBill / monthlyMHI : 0;
    result.combined = {
      totalUtilityBill,
      pctOfMHI: combinedPct,
      category: categorizeAffordability(combinedPct, thresholds),
    };
  }

  if (tracer.enabled) {
    tracer.node({
      label: 'Affordability (% of MHI)',
      formula: 'monthlyBill / (medianHouseholdIncome / 12)',
      inputs: { monthlyBill, medianHouseholdIncome: demographics.medianHouseholdIncome },
      result: pctOfMHI,
    });
    tracer.node({
      label: 'Poverty-level burden',
      formula: 'monthlyBill / (povertyIncomeThreshold / 12)',
      inputs: { monthlyBill, povertyIncomeThreshold: demographics.povertyIncomeThreshold },
      result: povertyPctOfIncome,
    });
  }

  return result;
}

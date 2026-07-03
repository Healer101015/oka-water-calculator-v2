/**
 * Annual infrastructure replacement funding.
 *
 * Two methods, selectable per profile:
 *  - 'straight-line': replacementCost / lifespan (the old What-If engine).
 *  - 'sinking-fund': level annual deposit that, earning interest, reaches the
 *    replacement cost by end of lifespan (the old Advisor engine; default).
 */
import type { FinancialInputs } from './schema/profile';

export function straightLineFunding(replacementCost: number, lifespanYears: number): number {
  if (lifespanYears <= 0) return 0;
  return replacementCost / lifespanYears;
}

export function sinkingFundFunding(
  replacementCost: number,
  lifespanYears: number,
  interestPct: number,
): number {
  if (replacementCost <= 0) return 0;
  if (lifespanYears <= 0) return replacementCost;
  const i = interestPct / 100;
  if (i < 0.00001) return replacementCost / lifespanYears;
  const growth = Math.pow(1 + i, lifespanYears) - 1;
  if (growth === 0) return replacementCost / lifespanYears;
  return (replacementCost * i) / growth;
}

/** Year-0 annual infrastructure funding per the profile's chosen method. */
export function annualInfrastructureFunding(financial: FinancialInputs): number {
  const { replacementCost, assetLifespanYears, fundingMethod } = financial.infrastructure;
  if (fundingMethod === 'straight-line') {
    return straightLineFunding(replacementCost, assetLifespanYears);
  }
  return sinkingFundFunding(replacementCost, assetLifespanYears, financial.reserves.interestPct);
}

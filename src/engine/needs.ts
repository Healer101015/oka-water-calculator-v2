/**
 * Annual revenue need: what the utility must collect in a given year to cover
 * operations, debt service, infrastructure funding, less grants.
 */
import type { CommunityProfile } from './schema/profile';
import type { RevenueNeedBreakdown } from './schema/results';
import { debtServiceForYear } from './debt';
import { annualInfrastructureFunding } from './infrastructure';
import { type Tracer, noTrace } from './trace';

export interface NeedOptions {
  /**
   * Apply cost inflation (O&M and infrastructure funding) compounded to the
   * analysis year. Snapshots compare in today's dollars (false, matching the
   * old What-If view); multi-year projections inflate (true).
   */
  inflate: boolean;
}

export function grantsForYear(profile: CommunityProfile, year: number): number {
  return profile.financial.grants
    .filter((g) => g.year === year)
    .reduce((sum, g) => sum + g.amount, 0);
}

export function revenueNeedForYear(
  profile: CommunityProfile,
  year: number,
  options: NeedOptions,
  tracer: Tracer = noTrace,
): RevenueNeedBreakdown {
  const fin = profile.financial;
  const inflationFactor = options.inflate && year > 0 ? Math.pow(1 + fin.inflationPct / 100, year) : 1;

  const operatingCost = fin.operatingCost * inflationFactor;
  const debt = debtServiceForYear(fin, year);
  const infrastructureFunding = annualInfrastructureFunding(fin) * inflationFactor;
  const grants = grantsForYear(profile, year);

  const includeInfra = fin.reserves.includeInRevenueNeed;
  const net = operatingCost + debt.total + (includeInfra ? infrastructureFunding : 0) - grants;

  if (tracer.enabled) {
    tracer.node({
      label: `Annual revenue need (year ${year})`,
      formula: 'O&M + debt service + infrastructure funding - grants',
      inputs: {
        'O&M': operatingCost,
        'debt service': debt.total,
        'infrastructure funding': includeInfra ? infrastructureFunding : 0,
        grants,
      },
      result: net,
    });
  }

  return {
    operatingCost,
    existingDebtService: debt.existing,
    loanDebtService: debt.loans,
    projectDebtService: debt.projectLoans,
    totalDebtService: debt.total,
    infrastructureFunding,
    grants,
    net,
  };
}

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

/**
 * Net effect of planned budget changes active in a given year, year-0 dollars.
 * A change applies from its startYear through its endYear (inclusive), or
 * permanently when endYear is absent.
 */
export function budgetChangesForYear(profile: CommunityProfile, year: number): number {
  return (profile.financial.budgetChanges ?? [])
    .filter((b) => year >= b.startYear && (b.endYear === undefined || year <= b.endYear))
    .reduce((sum, b) => sum + b.annualAmount, 0);
}

export function revenueNeedForYear(
  profile: CommunityProfile,
  year: number,
  options: NeedOptions,
  tracer: Tracer = noTrace,
): RevenueNeedBreakdown {
  const fin = profile.financial;
  const inflationFactor = options.inflate && year > 0 ? Math.pow(1 + fin.inflationPct / 100, year) : 1;

  // Planned budget changes adjust the base O&M in year-0 dollars, then the
  // whole budget inflates together.
  const budgetDelta = budgetChangesForYear(profile, year);
  const operatingCost = Math.max(0, fin.operatingCost + budgetDelta) * inflationFactor;
  const debt = debtServiceForYear(fin, year);
  const infrastructureFunding = annualInfrastructureFunding(fin) * inflationFactor;
  const grants = grantsForYear(profile, year);

  const includeInfra = fin.reserves.includeInRevenueNeed;
  const net = operatingCost + debt.total + (includeInfra ? infrastructureFunding : 0) - grants;

  if (tracer.enabled) {
    tracer.node({
      label: `Annual revenue need (year ${year})`,
      formula: '(base O&M + planned budget changes) x inflation + debt service + infrastructure funding - grants',
      inputs: {
        'O&M (incl. planned changes)': operatingCost,
        'planned budget changes (year-0 $)': budgetDelta,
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

/**
 * The unified multi-year projection engine.
 *
 * Both the What-If view (step-function rate plan: year 0 current, years >= 1
 * what-if) and the Financial Advisor (rate plan produced by the transition
 * planner) run through this single loop, so their tables can never disagree
 * on formulas.
 *
 * Per year: grow customers per class -> inflate O&M and infrastructure
 * funding -> debt service (existing + loans + loan-funded projects) ->
 * grants -> revenue at that year's rates -> reserve roll-forward from the
 * profile's starting balance -> metrics + affordability.
 *
 * Reserve roll-forward: closing = opening + interest(on positive opening)
 * + revenue gap - capital funded from reserves. The gap already nets grants
 * (revenue need subtracts them), so grants are NOT credited to reserves a
 * second time — the old advisor double-counted them (see DIVERGENCES.md).
 */
import type { CommunityProfile, RateStructure } from './schema/profile';
import type { ProjectionYear } from './schema/results';
import { assessAffordability } from './affordability';
import { computeBill } from './billing';
import { newLoansInYear } from './debt';
import { computeMetrics } from './metrics';
import { revenueNeedForYear } from './needs';
import { computeRevenue, effectiveRatesForClass, representativeClass, typicalUsage } from './revenue';
import { affordabilityThresholdsFor } from './snapshot';

/** Supplies the rate structure in effect for each projection year. */
export type RatePlan = (yearIndex: number) => RateStructure;

export function project(
  profile: CommunityProfile,
  ratePlan: RatePlan,
  years: number = profile.financial.projectionYears,
): ProjectionYear[] {
  const fin = profile.financial;
  const thresholds = affordabilityThresholdsFor(profile);
  const repClass = representativeClass(profile.customerClasses);
  const growth = 1 + fin.customerGrowthPct / 100;

  const out: ProjectionYear[] = [];
  let reserveOpening = fin.reserves.startingBalance;

  for (let year = 0; year <= years; year++) {
    const rates = ratePlan(year);
    const growthFactor = Math.pow(growth, year);
    const countsByClass: Record<string, number> = {};
    let totalCustomers = 0;
    for (const cls of profile.customerClasses) {
      countsByClass[cls.id] = cls.customerCount * growthFactor;
      totalCustomers += countsByClass[cls.id];
    }

    const revenue = computeRevenue(profile.customerClasses, rates, countsByClass);
    const need = revenueNeedForYear(profile, year, { inflate: true });
    const gap = revenue.split.total - need.net;

    const capitalSpend = fin.projects.filter((p) => p.year === year).reduce((s, p) => s + p.cost, 0);
    const capitalFromReserves = fin.projects
      .filter((p) => p.year === year && p.funding === 'reserves')
      .reduce((s, p) => s + p.cost, 0);

    // Interest accrues on a positive opening balance from year 1 on; the
    // interestAdjustment drifts the earning rate linearly over time.
    let interestEarned = 0;
    if (year > 0 && reserveOpening > 0) {
      const effRate = Math.max(
        0,
        fin.reserves.interestPct / 100 + (fin.interestAdjustmentPct / 100) * year,
      );
      interestEarned = reserveOpening * effRate;
    }
    const closing = reserveOpening + interestEarned + gap - capitalFromReserves;

    // Reserve adequacy: on track if at/above the straight-line path from the
    // starting balance to the target at targetYear.
    const target = fin.reserves.target;
    let onTrack = target <= 0;
    if (!onTrack && fin.reserves.targetYear > 0) {
      const progress = Math.min(1, year / fin.reserves.targetYear);
      const expected =
        fin.reserves.startingBalance + (target - fin.reserves.startingBalance) * progress;
      onTrack = closing >= expected;
    } else if (!onTrack) {
      onTrack = closing >= target;
    }

    const repRates = effectiveRatesForClass(rates, repClass);
    const repBill = computeBill(typicalUsage(repClass), repRates);
    const affordability = assessAffordability(repBill.total, profile.demographics, thresholds);

    const metrics = computeMetrics({
      totalRevenue: revenue.split.total,
      operatingCost: need.operatingCost,
      totalDebtService: need.totalDebtService,
      netRevenueNeed: need.net,
      reserveBalance: closing,
      reserveTarget: target,
      onTrackForTargetYear: onTrack,
      targets: profile.advisorSettings?.targets,
    });

    out.push({
      yearIndex: year,
      rates,
      customersByClass: countsByClass,
      totalCustomers,
      operatingCost: need.operatingCost,
      debtService: {
        existing: need.existingDebtService,
        loans: need.loanDebtService,
        projectLoans: need.projectDebtService,
        total: need.totalDebtService,
      },
      infrastructureFunding: need.infrastructureFunding,
      grants: need.grants,
      capitalSpend,
      capitalFromReserves,
      newLoans: newLoansInYear(fin, year),
      revenue: revenue.split.total,
      revenueNeed: need.net,
      gap,
      reserves: { opening: reserveOpening, interestEarned, closing },
      affordability,
      metrics,
    });

    reserveOpening = closing;
  }

  return out;
}

/** Rate plan for the What-If comparison: current rates in year 0, what-if after. */
export function whatIfRatePlan(profile: CommunityProfile): RatePlan {
  return (year) => (year === 0 ? profile.rates.current : profile.rates.whatIf);
}

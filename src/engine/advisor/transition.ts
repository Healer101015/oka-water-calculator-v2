/**
 * Advisor transition planner: choose a rate structure for each projection
 * year that steps from the current rates toward the ideal target under two
 * guards, then run the plan through the SAME unified projection engine the
 * What-If view uses.
 *
 * Guards per year:
 *  - Rate shock: no component may rise more than maxAnnualIncreasePct.
 *  - Solvency: while projected revenue < need, uniformly bump base + tier
 *    rates (bounded by the shock cap) up to solvency.maxIterations times.
 *  - Deficit floor: after a deficit year, every component rises at least
 *    minAnnualIncreasePctWhileInDeficit (the old tool declared this setting
 *    but never applied it).
 *
 * The current structure is first re-mapped onto the ideal tier boundaries
 * (each ideal tier starts at the current structure's marginal rate in that
 * usage band), so communities with fewer tiers than the target can actually
 * grow into the recommended structure — the old advisor could never enable
 * a tier the user had disabled.
 */
import type { AdvisorSettings, CommunityProfile, RateStructure, RateTier } from '../schema/profile';
import type { AdvisorConstraint, ProjectionYear } from '../schema/results';
import { revenueNeedForYear } from '../needs';
import { computeRevenue } from '../revenue';
import { project } from '../projection';
import { roundToCurrency } from './idealRates';

export interface TransitionResult {
  plan: RateStructure[];
  transition: ProjectionYear[];
  constraintsHit: AdvisorConstraint[];
}

/** Marginal $/kgal rate the structure charges at a given usage point. */
function marginalRateAt(rates: RateStructure, usage: number): number {
  let prev = 0;
  for (let i = 0; i < rates.tiers.length; i++) {
    const tier = rates.tiers[i];
    if (tier.upTo === null || usage <= tier.upTo || i === rates.tiers.length - 1) {
      return tier.rate;
    }
    prev = tier.upTo;
  }
  void prev;
  return rates.tiers.length > 0 ? rates.tiers[rates.tiers.length - 1].rate : 0;
}

/** Re-express the current structure on the ideal tier boundaries. */
function remapToBoundaries(current: RateStructure, idealTiers: RateTier[]): RateStructure {
  let prev = 0;
  const tiers = idealTiers.map((tier) => {
    // Sample the current marginal rate at the midpoint of this band.
    const upper = tier.upTo ?? prev * 2 + 1000;
    const midpoint = (prev + upper) / 2;
    if (tier.upTo !== null) prev = tier.upTo;
    return { upTo: tier.upTo, rate: marginalRateAt(current, midpoint) };
  });
  return { baseRate: current.baseRate, addonFee: current.addonFee, tiers };
}

function stepComponent(
  prev: number,
  target: number,
  stepFactor: number,
  maxIncrease: number,
  minIncrease: number,
): { value: number; shockCapped: boolean } {
  const next = prev + (target - prev) * stepFactor;
  const maxAllowed = prev * (1 + maxIncrease);
  const minAllowed = prev * (1 - maxIncrease);
  // Snap to target when it is already within the allowed band.
  if (target >= minAllowed && target <= maxAllowed) {
    let value = target;
    if (minIncrease > 0 && target > prev) value = Math.max(value, prev * (1 + minIncrease));
    return { value: roundToCurrency(Math.min(value, maxAllowed)), shockCapped: false };
  }
  let value = Math.max(minAllowed, Math.min(next, maxAllowed));
  const shockCapped = value !== next;
  if (minIncrease > 0 && target > prev) value = Math.max(value, Math.min(prev * (1 + minIncrease), maxAllowed));
  return { value: roundToCurrency(value), shockCapped };
}

export function planTransition(
  profile: CommunityProfile,
  settings: AdvisorSettings,
  idealRates: RateStructure,
): TransitionResult {
  const constraints = new Set<AdvisorConstraint>();
  const years = profile.financial.projectionYears;
  const stepFactor = 1 / Math.max(1, years);
  const maxInc = settings.maxAnnualIncreasePct / 100;
  const growth = 1 + profile.financial.customerGrowthPct / 100;
  const staticAddon = profile.rates.current.addonFee;

  const plan: RateStructure[] = [profile.rates.current];
  let prevRates = remapToBoundaries(profile.rates.current, idealRates.tiers);
  let prevHadDeficit = false;

  for (let year = 1; year <= years; year++) {
    const need = revenueNeedForYear(profile, year, { inflate: true }).net;
    const growthFactor = Math.pow(growth, year);
    const countsByClass: Record<string, number> = {};
    for (const cls of profile.customerClasses) {
      countsByClass[cls.id] = cls.customerCount * growthFactor;
    }
    const revenueAt = (rates: RateStructure) =>
      computeRevenue(profile.customerClasses, rates, countsByClass).split.total;

    const minInc = prevHadDeficit ? settings.minAnnualIncreasePctWhileInDeficit / 100 : 0;

    // Step each component toward ideal.
    const base = stepComponent(prevRates.baseRate, idealRates.baseRate, stepFactor, maxInc, minInc);
    if (base.shockCapped) constraints.add('rate-shock-cap');
    const tiers = prevRates.tiers.map((tier, i) => {
      const ideal = idealRates.tiers[i];
      const stepped = stepComponent(tier.rate, ideal?.rate ?? tier.rate, stepFactor, maxInc, minInc);
      if (stepped.shockCapped) constraints.add('rate-shock-cap');
      // Interpolate finite limits toward the ideal boundary.
      let upTo = tier.upTo;
      if (ideal && ideal.upTo !== null && tier.upTo !== null) {
        upTo = Math.round(tier.upTo + (ideal.upTo - tier.upTo) * stepFactor);
      } else if (ideal) {
        upTo = ideal.upTo;
      }
      return { upTo, rate: stepped.value };
    });

    let rates: RateStructure = { baseRate: base.value, addonFee: staticAddon, tiers };

    // Solvency loop: bump base + tier rates until revenue meets need,
    // bounded by the annual shock cap relative to the previous year.
    let revenue = revenueAt(rates);
    let iterations = 0;
    while (revenue < need && iterations < settings.solvency.maxIterations) {
      const shortfall = need - revenue;
      if (shortfall < 1) break;
      let factor = settings.solvency.stepPct / 100;
      if (revenue > 0) factor = Math.max(factor, (shortfall * 0.1) / revenue);
      factor = Math.min(factor, maxInc);

      const bump = (value: number, prevValue: number) =>
        roundToCurrency(Math.min(value * (1 + factor), prevValue * (1 + maxInc)));

      const bumped: RateStructure = {
        baseRate: bump(rates.baseRate, prevRates.baseRate),
        addonFee: staticAddon,
        tiers: rates.tiers.map((t, i) => ({
          upTo: t.upTo,
          rate: bump(t.rate, prevRates.tiers[i]?.rate ?? t.rate),
        })),
      };
      const bumpedRevenue = revenueAt(bumped);
      if (bumpedRevenue <= revenue) break; // shock cap saturated; no progress possible
      rates = bumped;
      revenue = bumpedRevenue;
      iterations++;
    }
    if (iterations >= settings.solvency.maxIterations && revenue < need) {
      constraints.add('solvency-max-iterations');
    }

    plan.push(rates);
    prevRates = rates;
    prevHadDeficit = revenue < need;
  }

  const transition = project(profile, (year) => plan[Math.min(year, plan.length - 1)], years);
  return { plan, transition, constraintsHit: [...constraints] };
}

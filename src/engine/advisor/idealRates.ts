/**
 * Derive the "ideal" long-term target rate structure.
 *
 * Approach (generalized from the old advisor to N tiers and multiple
 * customer classes):
 *  1. Target = revenue need in year 1 (inflated).
 *  2. The add-on fee is held static at the current add-on fee (it represents
 *     an existing surcharge, e.g. a debt rider, not an optimizable knob).
 *  3. Classes with a full rate override contribute fixed revenue; their share
 *     is subtracted from the target.
 *  4. The remainder is split base : volumetric by the configured proportions.
 *  5. Tier boundaries come from the representative class's average usage x
 *     the configured limit factors; tier rates are a base unit rate x the
 *     configured multipliers, solved so system volumetric revenue meets its
 *     share exactly.
 *  6. If the representative average bill would exceed the affordability cap
 *     (EPA % of MHI, minus other utilities in 'combined' mode), base and tier
 *     rates are scaled down (never the add-on fee).
 */
import type { AdvisorSettings, CommunityProfile, RateStructure, RateTier } from '../schema/profile';
import type { AdvisorConstraint } from '../schema/results';
import { computeBill } from '../billing';
import { revenueNeedForYear } from '../needs';
import { computeRevenue, effectiveRatesForClass, normalizedDistribution, representativeClass, typicalUsage, MONTHS_PER_YEAR } from '../revenue';

export function roundToCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}

export interface IdealRatesResult {
  rates: RateStructure;
  constraintsHit: AdvisorConstraint[];
}

/** Gallons priced by each tier for a customer using `usage` gal/month. */
function usageByTier(tiers: RateTier[], usage: number): number[] {
  let remaining = usage;
  let prev = 0;
  return tiers.map((tier, i) => {
    const isLast = i === tiers.length - 1;
    let inTier: number;
    if (isLast || tier.upTo === null) {
      inTier = Math.max(0, remaining);
    } else {
      inTier = Math.min(Math.max(0, remaining), Math.max(0, tier.upTo - prev));
      prev = tier.upTo;
    }
    remaining -= inTier;
    return inTier;
  });
}

export function deriveIdealRates(
  profile: CommunityProfile,
  settings: AdvisorSettings,
): IdealRatesResult {
  const constraintsHit: AdvisorConstraint[] = [];
  const repClass = representativeClass(profile.customerClasses);
  const avgUsage = typicalUsage(repClass);

  const targetNeed = revenueNeedForYear(profile, 1, { inflate: true }).net;
  const staticAddon = profile.rates.current.addonFee;

  // Tier skeleton from limit factors; last tier unlimited.
  const tierCount = settings.tierMultipliers.length;
  const limits = settings.tierLimitFactors
    .slice(0, Math.max(0, tierCount - 1))
    .map((f) => Math.round(avgUsage * f));
  const tiers: RateTier[] = [];
  for (let i = 0; i < tierCount; i++) {
    tiers.push({ upTo: i < tierCount - 1 ? (limits[i] ?? Math.round(avgUsage * (i + 1))) : null, rate: 0 });
  }

  // Revenue coefficients over the non-override classes:
  //   base revenue     = baseRate * 12 * B
  //   addon revenue    = addonFee * 12 * A
  //   volumetric rev   = unitRate * 12 * V   (tier rate_i = unitRate * mult_i)
  let B = 0;
  let A = 0;
  let V = 0;
  let overrideRevenue = 0;
  for (const cls of profile.customerClasses) {
    if (cls.rateOverride) {
      const bill = computeBill(typicalUsage(cls), cls.rateOverride);
      overrideRevenue += bill.total * cls.customerCount * MONTHS_PER_YEAR;
      continue;
    }
    const m = cls.rateMultipliers;
    B += cls.customerCount * (m?.base ?? 1);
    A += cls.customerCount * (m?.addon ?? 1);
    const dist = normalizedDistribution(cls);
    const points = dist
      ? dist.map((b) => ({ usage: b.usage, customers: cls.customerCount * b.share }))
      : [{ usage: cls.avgMonthlyUsage, customers: cls.customerCount }];
    for (const p of points) {
      const gals = usageByTier(tiers, p.usage);
      let factor = 0;
      for (let i = 0; i < gals.length; i++) {
        factor += (gals[i] / 1000) * settings.tierMultipliers[i];
      }
      V += p.customers * factor * (m?.volumetric ?? 1);
    }
  }

  const addonRevenue = staticAddon * A * MONTHS_PER_YEAR;
  const remaining = Math.max(0, targetNeed - addonRevenue - overrideRevenue);

  const baseShare = settings.revenueSplit.basePct;
  const volShare = settings.revenueSplit.volumetricPct;
  const shareTotal = baseShare + volShare;
  const baseTarget = shareTotal > 0 ? remaining * (baseShare / shareTotal) : remaining;
  const volTarget = shareTotal > 0 ? remaining * (volShare / shareTotal) : 0;

  const baseRate = B > 0 ? baseTarget / (B * MONTHS_PER_YEAR) : 0;
  const unitRate = V > 0 ? volTarget / (V * MONTHS_PER_YEAR) : 0;
  for (let i = 0; i < tiers.length; i++) {
    tiers[i].rate = roundToCurrency(unitRate * settings.tierMultipliers[i]);
  }

  let rates: RateStructure = {
    baseRate: roundToCurrency(baseRate),
    addonFee: staticAddon,
    tiers,
  };

  // Correct rounding drift: scale adjustable components to hit the target.
  const revenueCheck = computeRevenue(profile.customerClasses, rates).split.total;
  if (revenueCheck > 0 && targetNeed > 0 && Math.abs(revenueCheck - targetNeed) > 0.001 * targetNeed) {
    const adjustable = revenueCheck - addonRevenue - overrideRevenue;
    const adjustableTarget = targetNeed - addonRevenue - overrideRevenue;
    if (adjustable > 0 && adjustableTarget > 0) {
      const scale = adjustableTarget / adjustable;
      rates = scaleAdjustable(rates, scale);
    }
  }

  // Affordability cap on the representative average bill.
  const monthlyMHI = profile.demographics.medianHouseholdIncome / 12;
  let maxAffordableBill = monthlyMHI * (settings.epaThresholdPct / 100);
  if (settings.affordabilityBasis === 'combined' && profile.demographics.otherMonthlyUtilityBill) {
    maxAffordableBill -= profile.demographics.otherMonthlyUtilityBill;
  }
  const repRates = effectiveRatesForClass(rates, repClass);
    const idealAvgBill = computeBill(avgUsage, repRates).total;
    if (maxAffordableBill > 0 && idealAvgBill > maxAffordableBill) {
      // Fix: account for add-on multiplier when computing adjustable part
      const addonMultiplier = repClass.rateMultipliers?.addon ?? 1;
      const adjustablePart = idealAvgBill - (staticAddon * addonMultiplier);
      if (adjustablePart > 0) {
        const excess = idealAvgBill - maxAffordableBill;
        const scale = Math.max(0, (adjustablePart - excess) / adjustablePart);
        rates = scaleAdjustable(rates, scale);
        constraintsHit.push('affordability-cap');
      }
    }

  return { rates, constraintsHit };
}

function scaleAdjustable(rates: RateStructure, scale: number): RateStructure {
  return {
    baseRate: roundToCurrency(rates.baseRate * scale),
    addonFee: rates.addonFee,
    tiers: rates.tiers.map((t) => ({ upTo: t.upTo, rate: roundToCurrency(t.rate * scale) })),
  };
}

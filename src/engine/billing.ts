/**
 * Tiered billing: price a month's usage under a rate structure.
 */
import type { RateStructure } from './schema/profile';
import type { BillBreakdown, TierCharge } from './schema/results';
import { type Tracer, noTrace } from './trace';

export const GALLONS_PER_UNIT = 1000;

/**
 * Walk the tiers: each tier prices the usage between the previous tier's
 * ceiling and its own; an unlimited (upTo: null) last tier absorbs the rest.
 * If the last tier has a finite ceiling, usage beyond it is still priced at
 * the last tier's rate (matches the old tool, where the last enabled tier
 * always took all remaining usage).
 */
export function computeBill(
  usage: number,
  rates: RateStructure,
  tracer: Tracer = noTrace,
): BillBreakdown {
  const tierCharges: TierCharge[] = [];
  let remaining = Math.max(0, usage);
  let previousCeiling = 0;
  let volumetric = 0;

  for (let i = 0; i < rates.tiers.length; i++) {
    const tier = rates.tiers[i];
    const isLast = i === rates.tiers.length - 1;
    let gallons: number;
    if (isLast || tier.upTo === null) {
      gallons = remaining;
    } else {
      gallons = Math.min(remaining, Math.max(0, tier.upTo - previousCeiling));
      previousCeiling = tier.upTo;
    }
    const cost = (gallons / GALLONS_PER_UNIT) * tier.rate;
    tierCharges.push({ tierIndex: i, gallons, rate: tier.rate, cost });
    volumetric += cost;
    remaining -= gallons;
    if (remaining <= 0 && !isLast) {
      // Emit zero rows for the remaining tiers so UI tables stay aligned.
      for (let j = i + 1; j < rates.tiers.length; j++) {
        tierCharges.push({ tierIndex: j, gallons: 0, rate: rates.tiers[j].rate, cost: 0 });
      }
      break;
    }
  }

  const total = rates.baseRate + rates.addonFee + volumetric;

  if (tracer.enabled) {
    tracer.node({
      label: 'Monthly bill',
      formula: 'baseRate + addonFee + volumetric charges',
      inputs: {
        baseRate: rates.baseRate,
        addonFee: rates.addonFee,
        volumetric,
        usage,
      },
      result: total,
      children: tierCharges
        .filter((t) => t.gallons > 0)
        .map((t) => ({
          id: `tier${t.tierIndex}`,
          label: `Tier ${t.tierIndex + 1} charge`,
          formula: '(gallons / 1000) x rate',
          inputs: { gallons: t.gallons, rate: t.rate },
          result: t.cost,
        })),
    });
  }

  return {
    usage: Math.max(0, usage),
    base: rates.baseRate,
    addon: rates.addonFee,
    tierCharges,
    volumetric,
    total,
  };
}

/** Total monthly bill only (no breakdown allocation). */
export function billTotal(usage: number, rates: RateStructure): number {
  return computeBill(usage, rates).total;
}

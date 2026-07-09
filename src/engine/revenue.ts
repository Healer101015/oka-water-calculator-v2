/**
 * Annual revenue aggregation across customer classes.
 *
 * Each class prices at its effective rates: an explicit per-class override if
 * present, otherwise the shared structure scaled by the class's multipliers.
 * Volumetric revenue integrates over the class's usage distribution when one
 * is provided; otherwise every customer is priced at the class average (the
 * old tool's single-average model).
 */
import type { CustomerClass, RateStructure, UsageHistogramBin } from './schema/profile';
import type { ClassRevenue, RevenueSplit } from './schema/results';
import { computeBill } from './billing';

export const MONTHS_PER_YEAR = 12;

export function effectiveRatesForClass(shared: RateStructure, cls: CustomerClass): RateStructure {
  if (cls.rateOverride) return cls.rateOverride;
  const m = cls.rateMultipliers;
  if (!m) return shared;
  return {
    baseRate: shared.baseRate * (m.base ?? 1),
    addonFee: shared.addonFee * (m.addon ?? 1),
    tiers: shared.tiers.map((t) => ({ upTo: t.upTo, rate: t.rate * (m.volumetric ?? 1) })),
  };
}

/**
 * Usage distribution bins with shares defensively normalized to sum to 1.
 * Returns null when the class has no usable distribution.
 */
export function normalizedDistribution(cls: CustomerClass): UsageHistogramBin[] | null {
  const dist = cls.usageDistribution;
  if (!dist || dist.length === 0) return null;
  const totalShare = dist.reduce((s, b) => s + b.share, 0);
  if (totalShare <= 0) return null;
  return dist.map((b) => ({ usage: b.usage, share: b.share / totalShare }));
}

/**
 * The usage of a typical customer in this class: the distribution-implied
 * mean when a distribution is present, else the entered class average. Keeps
 * billed volume, average bills, and affordability consistent with whatever
 * usage data the class actually carries.
 */
export function typicalUsage(cls: CustomerClass): number {
  const dist = normalizedDistribution(cls);
  if (!dist) return cls.avgMonthlyUsage;
  return dist.reduce((s, b) => s + b.usage * b.share, 0);
}

function emptySplit(tierCount: number): RevenueSplit {
  return {
    base: 0,
    addon: 0,
    volumetricByTier: new Array(tierCount).fill(0),
    volumetric: 0,
    total: 0,
    fixed: 0,
    variable: 0,
  };
}

export function computeClassRevenue(cls: CustomerClass, shared: RateStructure): ClassRevenue {
  const rates = effectiveRatesForClass(shared, cls);
  const split = emptySplit(rates.tiers.length);

  split.base = cls.customerCount * rates.baseRate * MONTHS_PER_YEAR;
  split.addon = cls.customerCount * rates.addonFee * MONTHS_PER_YEAR;

  // Usage points to price: normalized distribution bins, or the class average.
  const dist = normalizedDistribution(cls);
  const points = dist
    ? dist.map((b) => ({ usage: b.usage, customers: cls.customerCount * b.share }))
    : [{ usage: cls.avgMonthlyUsage, customers: cls.customerCount }];

  for (const point of points) {
    const bill = computeBill(point.usage, rates);
    for (const charge of bill.tierCharges) {
      split.volumetricByTier[charge.tierIndex] += charge.cost * point.customers * MONTHS_PER_YEAR;
    }
  }
  split.volumetric = split.volumetricByTier.reduce((a, b) => a + b, 0);
  split.fixed = split.base + split.addon;
  split.variable = split.volumetric;
  split.total = split.fixed + split.variable;

  return {
    classId: cls.id,
    className: cls.name,
    customerCount: cls.customerCount,
    avgBill: computeBill(typicalUsage(cls), rates),
    revenue: split,
  };
}

export interface AggregateRevenue {
  perClass: ClassRevenue[];
  split: RevenueSplit;
  /** Total annual billed volume, gallons. */
  billedGal: number;
  totalCustomers: number;
}

export function computeRevenue(
  classes: CustomerClass[],
  shared: RateStructure,
  /** Optional per-class customer-count override (used by projections for growth). */
  countsByClass?: Record<string, number>,
): AggregateRevenue {
  const tierCount = shared.tiers.length;
  const agg = emptySplit(tierCount);
  const perClass: ClassRevenue[] = [];
  let billedGal = 0;
  let totalCustomers = 0;

  for (const cls of classes) {
    const effective =
      countsByClass && countsByClass[cls.id] !== undefined
        ? { ...cls, customerCount: countsByClass[cls.id] }
        : cls;
    const cr = computeClassRevenue(effective, shared);
    perClass.push(cr);
    agg.base += cr.revenue.base;
    agg.addon += cr.revenue.addon;
    for (let i = 0; i < cr.revenue.volumetricByTier.length; i++) {
      if (i >= agg.volumetricByTier.length) agg.volumetricByTier.push(0);
      agg.volumetricByTier[i] += cr.revenue.volumetricByTier[i];
    }
    billedGal += effective.customerCount * typicalUsage(effective) * MONTHS_PER_YEAR;
    totalCustomers += effective.customerCount;
  }

  agg.volumetric = agg.volumetricByTier.reduce((a, b) => a + b, 0);
  agg.fixed = agg.base + agg.addon;
  agg.variable = agg.volumetric;
  agg.total = agg.fixed + agg.variable;

  return { perClass, split: agg, billedGal, totalCustomers };
}

/** The class whose average bill drives headline affordability. */
export function representativeClass(classes: CustomerClass[]): CustomerClass {
  return classes.find((c) => c.kind === 'residential' && !c.outsideCityLimits) ?? classes[0];
}

import { describe, expect, it } from 'vitest';
import { computeRevenue, effectiveRatesForClass, normalizedDistribution, typicalUsage } from '../revenue';
import type { CustomerClass, RateStructure } from '../schema/profile';

const rates: RateStructure = {
  baseRate: 10,
  addonFee: 5,
  tiers: [
    { upTo: 3000, rate: 4 },
    { upTo: null, rate: 8 },
  ],
};

function cls(partial: Partial<CustomerClass>): CustomerClass {
  return {
    id: 'c',
    name: 'C',
    kind: 'residential',
    outsideCityLimits: false,
    customerCount: 100,
    avgMonthlyUsage: 5000,
    ...partial,
  };
}

describe('computeRevenue', () => {
  it('single class matches count x bill x 12', () => {
    const { split } = computeRevenue([cls({})], rates);
    // bill = 10 + 5 + 3*4 + 2*8 = 43
    expect(split.total).toBeCloseTo(100 * 43 * 12);
    expect(split.fixed).toBeCloseTo(100 * 15 * 12);
    expect(split.volumetricByTier[0]).toBeCloseTo(100 * 12 * 12);
    expect(split.volumetricByTier[1]).toBeCloseTo(100 * 16 * 12);
  });

  it('is invariant under class splitting (property: 1xN == 2x(N/2))', () => {
    const one = computeRevenue([cls({ customerCount: 200 })], rates).split.total;
    const two = computeRevenue(
      [cls({ id: 'a', customerCount: 120 }), cls({ id: 'b', customerCount: 80 })],
      rates,
    ).split.total;
    expect(two).toBeCloseTo(one, 6);
  });

  it('histogram revenue >= point revenue for convex (increasing) tiers', () => {
    const point = computeRevenue([cls({})], rates).split.total;
    const spread = computeRevenue(
      [
        cls({
          usageDistribution: [
            { usage: 1000, share: 0.5 },
            { usage: 9000, share: 0.5 },
          ],
        }),
      ],
      rates,
    ).split.total;
    // avg usage is 5000 either way, but pricing the spread through increasing
    // tiers yields more revenue than pricing everyone at the average.
    expect(spread).toBeGreaterThan(point);
  });

  it('applies rate multipliers (outside-city 1.5x volumetric)', () => {
    const outside = cls({ rateMultipliers: { base: 1, addon: 1, volumetric: 1.5 } });
    const eff = effectiveRatesForClass(rates, outside);
    expect(eff.tiers[0].rate).toBeCloseTo(6);
    expect(eff.baseRate).toBe(10);
  });

  it('rate override wins over multipliers', () => {
    const wholesale = cls({
      rateOverride: { baseRate: 100, addonFee: 0, tiers: [{ upTo: null, rate: 2 }] },
      rateMultipliers: { base: 9, addon: 9, volumetric: 9 },
    });
    const { split } = computeRevenue([wholesale], rates);
    // bill = 100 + 5000/1000*2 = 110
    expect(split.total).toBeCloseTo(100 * 110 * 12);
  });

  it('honors countsByClass overrides for projections', () => {
    const { split } = computeRevenue([cls({})], rates, { c: 200 });
    expect(split.total).toBeCloseTo(200 * 43 * 12);
  });

  it('normalizes distribution shares that do not sum to 1', () => {
    const exact = computeRevenue(
      [cls({ usageDistribution: [{ usage: 1000, share: 0.5 }, { usage: 9000, share: 0.5 }] })],
      rates,
    ).split.total;
    const unnormalized = computeRevenue(
      [cls({ usageDistribution: [{ usage: 1000, share: 0.4 }, { usage: 9000, share: 0.4 }] })],
      rates,
    ).split.total;
    expect(unnormalized).toBeCloseTo(exact, 6);
  });

  it('typicalUsage is the distribution-implied mean when a distribution exists', () => {
    const plain = cls({});
    expect(typicalUsage(plain)).toBe(5000);
    const spread = cls({
      avgMonthlyUsage: 5000, // stale entry; distribution wins
      usageDistribution: [
        { usage: 2000, share: 0.75 },
        { usage: 10000, share: 0.25 },
      ],
    });
    expect(typicalUsage(spread)).toBeCloseTo(4000);
    expect(normalizedDistribution(plain)).toBeNull();
  });

  it('billed volume follows the distribution-implied mean', () => {
    const { billedGal } = computeRevenue(
      [
        cls({
          customerCount: 10,
          avgMonthlyUsage: 5000,
          usageDistribution: [
            { usage: 2000, share: 0.5 },
            { usage: 4000, share: 0.5 },
          ],
        }),
      ],
      rates,
    );
    expect(billedGal).toBeCloseTo(10 * 3000 * 12);
  });

  it('ignores empty or zero-share distributions', () => {
    const zero = cls({ usageDistribution: [{ usage: 4000, share: 0 }] });
    expect(typicalUsage(zero)).toBe(5000);
    const { split } = computeRevenue([zero], rates);
    expect(split.total).toBeCloseTo(100 * 43 * 12); // falls back to the average model
  });
});

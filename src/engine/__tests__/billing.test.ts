import { describe, expect, it } from 'vitest';
import fc from 'fast-check';
import { computeBill, billTotal } from '../billing';
import type { RateStructure } from '../schema/profile';

const rates: RateStructure = {
  baseRate: 18.5,
  addonFee: 7.25,
  tiers: [
    { upTo: 4000, rate: 5.2 },
    { upTo: null, rate: 5.8 },
  ],
};

describe('computeBill', () => {
  it('prices the Ada default average usage exactly like the old tool', () => {
    // 4,000 gal @ 5.2 + 1,800 gal @ 5.8 + 18.50 + 7.25 = 56.99
    const bill = computeBill(5800, rates);
    expect(bill.total).toBeCloseTo(56.99, 10);
    expect(bill.tierCharges[0]).toMatchObject({ gallons: 4000, cost: 20.8 });
    expect(bill.tierCharges[1].gallons).toBeCloseTo(1800);
  });

  it('handles usage exactly at a tier boundary', () => {
    const bill = computeBill(4000, rates);
    expect(bill.tierCharges[0].gallons).toBe(4000);
    expect(bill.tierCharges[1].gallons).toBe(0);
    expect(bill.volumetric).toBeCloseTo(20.8);
  });

  it('handles zero usage (fixed charges only)', () => {
    const bill = computeBill(0, rates);
    expect(bill.total).toBeCloseTo(25.75);
    expect(bill.volumetric).toBe(0);
  });

  it('handles a single unlimited tier', () => {
    const bill = computeBill(10000, { baseRate: 0, addonFee: 0, tiers: [{ upTo: null, rate: 3 }] });
    expect(bill.total).toBeCloseTo(30);
  });

  it('prices usage beyond a finite last tier at the last tier rate', () => {
    const finite: RateStructure = {
      baseRate: 0,
      addonFee: 0,
      tiers: [
        { upTo: 1000, rate: 2 },
        { upTo: 2000, rate: 4 },
      ],
    };
    // 1000 @ 2 + 4000 @ 4 (last tier takes all remaining, like the old tool)
    expect(billTotal(5000, finite)).toBeCloseTo(2 + 16);
  });

  it('supports many tiers (the 19-tier customer)', () => {
    const tiers = Array.from({ length: 19 }, (_, i) => ({
      upTo: i === 18 ? null : (i + 1) * 1000,
      rate: 1 + i * 0.5,
    }));
    const bill = computeBill(19500, { baseRate: 5, addonFee: 0, tiers });
    expect(bill.tierCharges).toHaveLength(19);
    expect(bill.tierCharges[18].gallons).toBeCloseTo(1500);
  });

  it('is monotonically non-decreasing in usage (property)', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 0, max: 100000, noNaN: true }),
        fc.double({ min: 0, max: 100000, noNaN: true }),
        (a, b) => {
          const [lo, hi] = a <= b ? [a, b] : [b, a];
          return billTotal(lo, rates) <= billTotal(hi, rates) + 1e-9;
        },
      ),
    );
  });
});

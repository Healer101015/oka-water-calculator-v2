import { describe, expect, it } from 'vitest';
import { project, whatIfRatePlan } from '../projection';
import { fromLegacyState } from '../migrate/fromLegacyState';
import type { LegacyState } from '../migrate/fromLegacyState';

const baseLegacy: LegacyState = {
  communityName: 'Testville',
  medianIncome: 40000,
  povertyIncome: 26000,
  customerCount: 1000,
  avgMonthlyUsage: 5000,
  waterLossPercent: 10,
  operatingCost: 500000,
  debtPayments: 20000,
  debtTerm: 10,
  infrastructureCost: 2000000,
  interestRate: 3,
  assetLifespan: 40,
  projectionPeriod: 10,
  inflationRate: 2,
  customerGrowthRate: 1,
  interestAdjustment: 0,
  targetReserve: 250000,
  targetYear: 5,
  includeReserveInRevenue: true,
  loans: [],
  projects: [{ name: 'Tank', cost: 100000, year: 2, funding: 'reserves' }],
  grants: [{ name: 'G', amount: 50000, year: 3 }],
  currentBaseRate: 20,
  currentAddonFee: 5,
  currentTiers: [{ enabled: true, limit: 999999, rate: 5 }],
  futureBaseRate: 25,
  futureAddonFee: 5,
  futureTiers: [{ enabled: true, limit: 999999, rate: 6 }],
};

describe('project', () => {
  const profile = fromLegacyState(baseLegacy);
  const years = project(profile, whatIfRatePlan(profile));

  it('produces year 0..N inclusive', () => {
    expect(years).toHaveLength(11);
    expect(years[0].yearIndex).toBe(0);
  });

  it('year 0 uses current rates, later years use what-if rates', () => {
    expect(years[0].rates.baseRate).toBe(20);
    expect(years[1].rates.baseRate).toBe(25);
  });

  it('inflates O&M and compounds customer growth', () => {
    expect(years[0].operatingCost).toBeCloseTo(500000);
    expect(years[3].operatingCost).toBeCloseTo(500000 * Math.pow(1.02, 3));
    expect(years[5].totalCustomers).toBeCloseTo(1000 * Math.pow(1.01, 5));
  });

  it('conserves reserve flows: closing == opening + interest + gap - capitalFromReserves', () => {
    for (const y of years) {
      expect(y.reserves.closing).toBeCloseTo(
        y.reserves.opening + y.reserves.interestEarned + y.gap - y.capitalFromReserves,
        6,
      );
    }
    for (let i = 1; i < years.length; i++) {
      expect(years[i].reserves.opening).toBeCloseTo(years[i - 1].reserves.closing, 6);
    }
  });

  it('deducts reserve-funded capital in the project year', () => {
    expect(years[2].capitalFromReserves).toBe(100000);
    expect(years[1].capitalFromReserves).toBe(0);
  });

  it('nets grants out of revenue need in the grant year only', () => {
    expect(years[3].grants).toBe(50000);
    expect(years[3].revenueNeed).toBeLessThan(years[2].revenueNeed);
    expect(years[4].grants).toBe(0);
  });

  it('starts reserves from the configured starting balance', () => {
    const withReserves = fromLegacyState(baseLegacy);
    withReserves.financial.reserves.startingBalance = 3000000;
    const p = project(withReserves, whatIfRatePlan(withReserves));
    expect(p[0].reserves.opening).toBe(3000000);
    // A community "sitting on $3M" watches the balance answer the question
    // Duane asked: does it hold up over time?
    expect(p[0].reserves.closing).toBeCloseTo(3000000 + p[0].gap, 6);
  });

  it('earns interest only on positive opening balances from year 1', () => {
    expect(years[0].reserves.interestEarned).toBe(0);
    const withReserves = fromLegacyState(baseLegacy);
    withReserves.financial.reserves.startingBalance = 1000000;
    withReserves.financial.reserves.interestPct = 3;
    const p = project(withReserves, whatIfRatePlan(withReserves));
    if (p[1].reserves.opening > 0) {
      expect(p[1].reserves.interestEarned).toBeCloseTo(p[1].reserves.opening * 0.03, 6);
    }
  });
});

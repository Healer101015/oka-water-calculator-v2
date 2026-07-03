/**
 * Advisor invariants + loose golden alignment. Exact parity with the old
 * advisor is deliberately NOT asserted — it had defects the new engine fixes
 * (see fixtures/golden/DIVERGENCES.md): manual debt replacing loan debt,
 * grants double-credited to reserves, and disabled tiers that could never
 * join the transition.
 */
import { describe, expect, it } from 'vitest';
import { advise, evaluate } from '../index';
import { DEFAULT_ADVISOR_SETTINGS } from '../schema/profile';
import { computeBill } from '../billing';
import { fromLegacyState, type LegacyState } from '../migrate/fromLegacyState';

const fixtureModules = import.meta.glob('../../../fixtures/golden/*.json', { eager: true }) as Record<
  string,
  { default: { id: string; inputs: LegacyState; advisor: { projection: any[] } } }
>;
const fixtures = Object.values(fixtureModules).map((m) => m.default);

describe.each(fixtures.map((f) => [f.id, f] as const))('advisor invariants: %s', (_id, fixture) => {
  const profile = fromLegacyState(fixture.inputs);
  // Advisor default: sinking-fund infrastructure funding (the old advisor's method).
  profile.financial.infrastructure.fundingMethod = 'sinking-fund';
  const result = advise(profile);
  const settings = DEFAULT_ADVISOR_SETTINGS;
  const maxInc = settings.maxAnnualIncreasePct / 100;

  it('year 0 of the transition uses the current rates', () => {
    expect(result.transition[0].rates.baseRate).toBe(profile.rates.current.baseRate);
    expect(result.transition[0].rates.addonFee).toBe(profile.rates.current.addonFee);
  });

  it('covers the full projection period', () => {
    expect(result.transition).toHaveLength(profile.financial.projectionYears + 1);
  });

  it('never exceeds the rate-shock cap year-over-year after remapping', () => {
    // Year 1 is measured against the remapped current structure, so start at year 2.
    for (let y = 2; y < result.transition.length; y++) {
      const prev = result.transition[y - 1].rates;
      const cur = result.transition[y].rates;
      expect(cur.baseRate).toBeLessThanOrEqual(prev.baseRate * (1 + maxInc) + 0.011);
      cur.tiers.forEach((tier, i) => {
        const prevRate = prev.tiers[i]?.rate ?? tier.rate;
        expect(tier.rate).toBeLessThanOrEqual(prevRate * (1 + maxInc) + 0.011);
      });
    }
  });

  it('keeps the add-on fee static across the transition', () => {
    for (const year of result.transition) {
      expect(year.rates.addonFee).toBe(profile.rates.current.addonFee);
    }
  });

  it('ideal average bill respects the affordability cap when the cap bound', () => {
    if (result.constraintsHit.includes('affordability-cap')) {
      const bill = computeBill(profile.customerClasses[0].avgMonthlyUsage, result.idealRates).total;
      const cap = (profile.demographics.medianHouseholdIncome / 12) * (settings.epaThresholdPct / 100);
      expect(bill).toBeLessThanOrEqual(cap + 0.05);
    }
  });

  it('reaches (or converges toward) cost recovery by the final year', () => {
    const final = result.transition[result.transition.length - 1];
    const anyGuard = result.constraintsHit.length > 0;
    if (!anyGuard) {
      expect(final.revenue).toBeGreaterThanOrEqual(final.revenueNeed * 0.999);
    } else {
      // With guards active a residual deficit is allowed, but the trend must improve.
      const first = result.transition[1];
      expect(final.gap).toBeGreaterThanOrEqual(first.gap - 1);
    }
  });

  it('produces all three recommendation groups', () => {
    expect(result.recommendations.map((g) => g.horizon)).toEqual(['year1', 'years2to3', 'longTerm']);
    for (const group of result.recommendations) {
      expect(group.findings.length).toBeGreaterThan(0);
    }
  });

  it('aligns with the old advisor on year-0 revenue (same rates, same customers)', () => {
    const oldYear0 = fixture.advisor.projection?.[0];
    if (oldYear0) {
      expect(result.transition[0].revenue).toBeCloseTo(oldYear0.expectedRevenue, 0);
    }
  });
});

describe('advisor and what-if share one projection engine', () => {
  const profile = fromLegacyState(fixtures[0].inputs);
  it('advisor year-0 row equals the what-if projection year-0 row', () => {
    const whatIf = evaluate(profile).projection[0];
    const adv = advise(profile).transition[0];
    expect(adv.revenue).toBeCloseTo(whatIf.revenue, 6);
    expect(adv.revenueNeed).toBeCloseTo(whatIf.revenueNeed, 6);
    expect(adv.operatingCost).toBeCloseTo(whatIf.operatingCost, 6);
  });
});

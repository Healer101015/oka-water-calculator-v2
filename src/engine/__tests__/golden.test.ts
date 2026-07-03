/**
 * Golden-master parity: the new engine, fed each preset in legacy-compat
 * configuration (single class, straight-line infrastructure funding, zero
 * starting reserves), must reproduce the OLD tool's What-If snapshot numbers.
 *
 * Fixtures were captured from the old tool's own scripts (see
 * fixtures/capture/harness.mjs). Intentional formula changes are NOT covered
 * here — they are listed in fixtures/golden/DIVERGENCES.md and asserted via
 * invariants in advisor.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { evaluate } from '../index';
import { fromLegacyState, type LegacyState } from '../migrate/fromLegacyState';

interface GoldenFixture {
  id: string;
  inputs: LegacyState;
  currentResults: Record<string, any>;
  futureResults: Record<string, any>;
  waterLossResults: Record<string, any>;
  advisor: { idealRates: any; projection: any[] };
}

const fixtureModules = import.meta.glob('../../../fixtures/golden/*.json', { eager: true }) as Record<
  string,
  { default: GoldenFixture }
>;
const fixtures = Object.values(fixtureModules).map((m) => m.default);

const CENTS = 0.01;

describe.each(fixtures.map((f) => [f.id, f] as const))('golden parity: %s', (_id, fixture) => {
  const profile = fromLegacyState(fixture.inputs);
  const result = evaluate(profile);

  it('current monthly bill matches to the cent', () => {
    expect(result.current.representativeBill.total).toBeCloseTo(fixture.currentResults.totalBill, 6);
  });

  it('what-if monthly bill matches to the cent', () => {
    expect(result.whatIf.representativeBill.total).toBeCloseTo(fixture.futureResults.totalBill, 6);
  });

  it('affordability percentages match', () => {
    expect(result.current.affordability.pctOfMHI).toBeCloseTo(fixture.currentResults.affordabilityMHI, 8);
    expect(result.whatIf.affordability.pctOfMHI).toBeCloseTo(fixture.futureResults.affordabilityMHI, 8);
  });

  it('annual revenue matches', () => {
    expect(result.current.revenue.total).toBeCloseTo(fixture.currentResults.annualRevenue, 2);
    expect(result.whatIf.revenue.total).toBeCloseTo(fixture.futureResults.annualRevenue, 2);
  });

  it('annual revenue need, gap and coverage % match', () => {
    expect(result.current.revenueNeed.net).toBeCloseTo(fixture.currentResults.annualRevenueNeed, 2);
    expect(result.current.gap).toBeCloseTo(fixture.currentResults.revenueGap, 2);
    expect(result.current.metrics.costRecoveryPct).toBeCloseTo(fixture.currentResults.revenuePercentage, 4);
    expect(result.whatIf.revenueNeed.net).toBeCloseTo(fixture.futureResults.annualRevenueNeed, 2);
    expect(result.whatIf.gap).toBeCloseTo(fixture.futureResults.revenueGap, 2);
    expect(result.whatIf.metrics.costRecoveryPct).toBeCloseTo(fixture.futureResults.revenuePercentage, 4);
  });

  it('debt components match (existing+loans, project loans)', () => {
    expect(
      result.current.revenueNeed.existingDebtService + result.current.revenueNeed.loanDebtService,
    ).toBeCloseTo(fixture.currentResults.existingDebtPayments, 2);
    expect(result.current.revenueNeed.projectDebtService).toBeCloseTo(
      fixture.currentResults.nearTermProjectDebt,
      2,
    );
  });

  it('infrastructure reserve (straight-line) matches', () => {
    expect(result.current.revenueNeed.infrastructureFunding).toBeCloseTo(
      fixture.currentResults.infrastructureReserve,
      2,
    );
  });

  it('bill comparison rows match', () => {
    const goldenRows: Array<{ usage: number; bill: number; affordability: number }> =
      fixture.currentResults.billComparison;
    expect(result.current.billComparison).toHaveLength(goldenRows.length);
    goldenRows.forEach((row, i) => {
      expect(result.current.billComparison[i].usage).toBe(row.usage);
      expect(result.current.billComparison[i].bill).toBeCloseTo(row.bill, 6);
      expect(result.current.billComparison[i].pctOfMHI).toBeCloseTo(row.affordability, 8);
    });
  });

  it('water loss volume, value and poverty burden match', () => {
    const wl = fixture.waterLossResults;
    expect(result.current.waterLoss.lostGal).toBeCloseTo(wl.waterLossVolume, 1);
    expect(result.current.waterLoss.retailValueOfLoss).toBeCloseTo(wl.currentWaterLossFinancial, CENTS * 100);
    expect(result.current.waterLoss.pctOfRevenue).toBeCloseTo(wl.currentWaterLossPercent, 6);
    expect(result.whatIf.waterLoss.retailValueOfLoss).toBeCloseTo(wl.futureWaterLossFinancial, CENTS * 100);
    expect(result.current.affordability.povertyPctOfIncome).toBeCloseTo(wl.currentPovertyPercent, 8);
    expect(result.whatIf.affordability.povertyPctOfIncome).toBeCloseTo(wl.futurePovertyPercent, 8);
  });
});

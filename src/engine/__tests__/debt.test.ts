import { describe, expect, it } from 'vitest';
import { annualLoanPayment, debtServiceForYear } from '../debt';
import { FinancialInputsSchema } from '../schema/profile';

describe('annualLoanPayment', () => {
  it('matches the deployed tool (annual amortization): $2.5M @ 3.2% / 25yr', () => {
    // P*r(1+r)^n/((1+r)^n-1)
    const r = 0.032;
    const n = 25;
    const expected = (2500000 * r * Math.pow(1 + r, n)) / (Math.pow(1 + r, n) - 1);
    expect(annualLoanPayment(2500000, 3.2, 25)).toBeCloseTo(expected, 6);
  });

  it('zero interest divides principal evenly', () => {
    expect(annualLoanPayment(100000, 0, 10)).toBeCloseTo(10000);
  });

  it('one-year term repays principal plus one year of interest', () => {
    expect(annualLoanPayment(1000, 5, 1)).toBeCloseTo(1050);
  });

  it('returns 0 for degenerate inputs', () => {
    expect(annualLoanPayment(0, 5, 10)).toBe(0);
    expect(annualLoanPayment(1000, 5, 0)).toBe(0);
  });
});

describe('debtServiceForYear', () => {
  const financial = FinancialInputsSchema.parse({
    operatingCost: 1,
    existingDebt: { annualPayment: 50000, remainingYears: 5 },
    infrastructure: { replacementCost: 0, assetLifespanYears: 20 },
    reserves: {},
    loans: [{ id: 'l1', name: 'Plant', amount: 100000, interestPct: 0, termYears: 10, startYear: 2 }],
    projects: [
      { id: 'p1', name: 'Pipeline', cost: 200000, year: 3, funding: 'loan', loanInterestPct: 0, loanTermYears: 10 },
      { id: 'p2', name: 'Plant', cost: 999999, year: 0, funding: 'loan' }, // same name as loan -> de-duped
      { id: 'p3', name: 'Tank', cost: 50000, year: 1, funding: 'reserves' }, // not loan-funded
    ],
  });

  it('adds existing debt and loans together (fixes the old advisor replace bug)', () => {
    const y2 = debtServiceForYear(financial, 2);
    expect(y2.existing).toBe(50000);
    expect(y2.loans).toBeCloseTo(10000);
    expect(y2.projectLoans).toBe(0); // pipeline starts year 3; plant project de-duped
    expect(y2.total).toBeCloseTo(60000);
  });

  it('drops existing debt after its remaining term', () => {
    expect(debtServiceForYear(financial, 5).existing).toBe(0);
    expect(debtServiceForYear(financial, 4).existing).toBe(50000);
  });

  it('starts and ends project loans on schedule', () => {
    expect(debtServiceForYear(financial, 3).projectLoans).toBeCloseTo(20000);
    expect(debtServiceForYear(financial, 12).projectLoans).toBeCloseTo(20000);
    expect(debtServiceForYear(financial, 13).projectLoans).toBe(0);
  });

  it('never counts a loan-funded project that shares a loan name', () => {
    for (let y = 0; y < 30; y++) {
      const ds = debtServiceForYear(financial, y);
      // p2 (Plant, 999999 @ default 3%/20y) would add ~67k if counted.
      expect(ds.projectLoans).toBeLessThan(30000);
    }
  });
});

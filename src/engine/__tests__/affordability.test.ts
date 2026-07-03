import { describe, expect, it } from 'vitest';
import { assessAffordability, categorizeAffordability, categorizePoverty } from '../affordability';

const demographics = {
  medianHouseholdIncome: 43500,
  povertyIncomeThreshold: 27750,
  pctBelowPoverty: 19,
};

describe('affordability', () => {
  it('computes % of MHI like the old tool', () => {
    const r = assessAffordability(56.99, demographics);
    expect(r.pctOfMHI).toBeCloseTo(56.99 / (43500 / 12), 10);
    expect(r.povertyPctOfIncome).toBeCloseTo(56.99 / (27750 / 12), 10);
  });

  it('categorizes exactly at the boundaries (inclusive, like the old tool)', () => {
    expect(categorizeAffordability(0.015)).toBe('affordable');
    expect(categorizeAffordability(0.0150001)).toBe('moderate');
    expect(categorizeAffordability(0.025)).toBe('moderate');
    expect(categorizeAffordability(0.0250001)).toBe('burdensome');
  });

  it('poverty categories use exclusive > thresholds like the old tool', () => {
    expect(categorizePoverty(0.03)).toBe('affordable');
    expect(categorizePoverty(0.030001)).toBe('moderate');
    expect(categorizePoverty(0.05)).toBe('moderate');
    expect(categorizePoverty(0.050001)).toBe('high');
  });

  it('combined-utilities view includes the other bill', () => {
    const r = assessAffordability(50, { ...demographics, otherMonthlyUtilityBill: 45 });
    expect(r.combined).toBeDefined();
    expect(r.combined!.totalUtilityBill).toBe(95);
    expect(r.combined!.pctOfMHI).toBeCloseTo(95 / (43500 / 12), 10);
  });
});

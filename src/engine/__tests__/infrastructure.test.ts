import { describe, expect, it } from 'vitest';
import { sinkingFundFunding, straightLineFunding } from '../infrastructure';

describe('infrastructure funding', () => {
  it('straight line = cost / lifespan', () => {
    expect(straightLineFunding(14500000, 40)).toBeCloseTo(362500);
    expect(straightLineFunding(1000, 0)).toBe(0);
  });

  it('sinking fund matches the old advisor formula', () => {
    const i = 0.035;
    const n = 40;
    const expected = (14500000 * i) / (Math.pow(1 + i, n) - 1);
    expect(sinkingFundFunding(14500000, 40, 3.5)).toBeCloseTo(expected, 6);
  });

  it('sinking fund degenerates to straight line at ~0% interest', () => {
    expect(sinkingFundFunding(1000000, 25, 0)).toBeCloseTo(40000);
  });

  it('sinking fund deposit is below straight line when interest is positive', () => {
    expect(sinkingFundFunding(1000000, 25, 4)).toBeLessThan(40000);
  });
});

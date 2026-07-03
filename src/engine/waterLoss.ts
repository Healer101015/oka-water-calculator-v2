/**
 * Water loss: volume and financial impact.
 *
 * waterLossPct is defined as % of PRODUCTION lost (industry standard), so
 * produced = billed / (1 - loss). Numerically this matches the old tool's
 * "corrected formula" lost = billed * p / (1 - p).
 *
 * The lost volume is valued at the system's average retail rate (total
 * revenue per billed kgal) — the old tool's "revenue-equivalent" basis.
 */
import type { WaterLossResult } from './schema/results';
import { type Tracer, noTrace } from './trace';

export function assessWaterLoss(
  waterLossPct: number,
  billedGal: number,
  totalAnnualRevenue: number,
  tracer: Tracer = noTrace,
): WaterLossResult {
  const p = Math.min(Math.max(waterLossPct, 0), 99.9) / 100;
  const producedGal = p < 1 ? billedGal / (1 - p) : billedGal;
  const lostGal = producedGal - billedGal;

  const avgRetailRatePerKgal = billedGal > 0 ? (totalAnnualRevenue * 1000) / billedGal : 0;
  const retailValueOfLoss = (lostGal / 1000) * avgRetailRatePerKgal;
  const pctOfRevenue = totalAnnualRevenue > 0 ? retailValueOfLoss / totalAnnualRevenue : 0;

  if (tracer.enabled) {
    tracer.node({
      label: 'Water lost to leaks/theft',
      formula: 'billedGal x loss% / (1 - loss%)',
      inputs: { billedGal, lossPct: waterLossPct },
      result: lostGal,
    });
    tracer.node({
      label: 'Revenue-equivalent value of lost water',
      formula: '(lostGal / 1000) x average retail rate per 1,000 gal',
      inputs: { lostGal, avgRetailRatePerKgal },
      result: retailValueOfLoss,
    });
  }

  return { billedGal, producedGal, lostGal, retailValueOfLoss, pctOfRevenue };
}

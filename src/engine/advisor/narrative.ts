/**
 * Structured advisor findings — the content behind the recommendation cards
 * (Immediate Action / Looking Ahead / Financial Impact). Pure data; the UI
 * renders it.
 */
import type { CommunityProfile, RateStructure } from '../schema/profile';
import type {
  AdvisorConstraint,
  AdvisorFinding,
  AdvisorRecommendationGroup,
  ProjectionYear,
} from '../schema/results';

function pctChange(from: number, to: number): number | null {
  if (from === 0) return to === 0 ? 0 : null;
  return ((to - from) / from) * 100;
}

function money(v: number): string {
  return v.toLocaleString('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 2 });
}

function componentFinding(label: string, from: number, to: number): AdvisorFinding | null {
  const change = pctChange(from, to);
  if (change === null) {
    return {
      severity: 'info',
      title: `${label}: introduce at ${money(to)}`,
      detail: `${label} is currently ${money(from)}; the plan introduces it at ${money(to)}.`,
      value: money(to),
    };
  }
  if (Math.abs(change) < 0.5) return null;
  const dir = change > 0 ? 'Increase' : 'Decrease';
  return {
    severity: change > 12 ? 'warning' : 'info',
    title: `${dir} ${label} to ${money(to)}`,
    detail: `${label} moves from ${money(from)} to ${money(to)} (${change > 0 ? '+' : ''}${change.toFixed(1)}%).`,
    value: money(to),
  };
}

export function buildRecommendations(
  profile: CommunityProfile,
  idealRates: RateStructure,
  transition: ProjectionYear[],
  constraintsHit: AdvisorConstraint[],
): AdvisorRecommendationGroup[] {
  const year0 = transition[0];
  const year1 = transition[1] ?? year0;
  const lookahead = transition[Math.min(3, transition.length - 1)];
  const final = transition[transition.length - 1];

  // --- Year 1: immediate actions -----------------------------------------
  const year1Findings: AdvisorFinding[] = [];
  const baseFinding = componentFinding('base rate', year0.rates.baseRate, year1.rates.baseRate);
  if (baseFinding) year1Findings.push(baseFinding);
  year1.rates.tiers.forEach((tier, i) => {
    const fromRate = year0.rates.tiers[i]?.rate ?? 0;
    const f = componentFinding(`Tier ${i + 1} rate (per 1,000 gal)`, fromRate, tier.rate);
    if (f) year1Findings.push(f);
  });
  if (year1Findings.length === 0) {
    year1Findings.push({
      severity: 'success',
      title: 'No immediate rate change needed',
      detail: 'Current rates already cover the projected year-1 revenue need.',
    });
  }
  if (year1.gap < 0) {
    year1Findings.push({
      severity: 'warning',
      title: 'Year 1 still runs a deficit',
      detail: `Even after the planned increase, year-1 revenue falls ${money(-year1.gap)} short of the need. The rate-shock guard (max annual increase) is limiting how fast rates can rise.`,
    });
  }

  // --- Years 2-3: looking ahead -------------------------------------------
  const aheadFindings: AdvisorFinding[] = [];
  aheadFindings.push({
    severity: 'info',
    title: `Continue stepping toward the target structure`,
    detail: `By year ${lookahead.yearIndex}, the plan reaches a base rate of ${money(lookahead.rates.baseRate)} and a top-tier rate of ${money(lookahead.rates.tiers[lookahead.rates.tiers.length - 1]?.rate ?? 0)} per 1,000 gal, moving toward the long-term target of ${money(idealRates.baseRate)} base / ${money(idealRates.tiers[idealRates.tiers.length - 1]?.rate ?? 0)} top tier.`,
  });
  const firstSurplusYear = transition.find((y) => y.yearIndex > 0 && y.gap >= 0);
  aheadFindings.push(
    firstSurplusYear
      ? {
          severity: 'success',
          title: `Full cost recovery in year ${firstSurplusYear.yearIndex}`,
          detail: `The plan first covers the full revenue need in year ${firstSurplusYear.yearIndex}.`,
        }
      : {
          severity: 'danger',
          title: 'Full cost recovery not reached in the projection period',
          detail: 'Revenue never meets the need within the projection period under the rate-shock and affordability guards. Consider grants, cost reductions, or a longer transition.',
        },
  );

  // --- Financial impact ----------------------------------------------------
  const impactFindings: AdvisorFinding[] = [];
  const aff = year1.affordability;
  impactFindings.push({
    severity: aff.category === 'burdensome' ? 'danger' : aff.category === 'moderate' ? 'warning' : 'success',
    title: `Year-1 average bill: ${money(aff.monthlyBill)} (${(aff.pctOfMHI * 100).toFixed(2)}% of MHI)`,
    detail:
      aff.category === 'affordable'
        ? 'Below the affordability guideline for the median household.'
        : aff.category === 'moderate'
          ? 'Within the EPA guideline but approaching the threshold.'
          : 'Above the EPA affordability guideline for the median household.',
    value: `${(aff.pctOfMHI * 100).toFixed(2)}%`,
  });
  impactFindings.push({
    severity: aff.povertyCategory === 'high' ? 'danger' : aff.povertyCategory === 'moderate' ? 'warning' : 'success',
    title: `Poverty-level burden: ${(aff.povertyPctOfIncome * 100).toFixed(2)}% of income`,
    detail: 'Share of a poverty-threshold household income the average bill represents.',
  });
  const or = final.metrics.operatingRatio;
  impactFindings.push({
    severity: or >= final.metrics.operatingRatioTarget ? 'success' : or >= 1 ? 'warning' : 'danger',
    title: `Operating ratio reaches ${or.toFixed(2)} by year ${final.yearIndex} (target ${final.metrics.operatingRatioTarget})`,
    detail: 'Total revenue divided by operating expenses plus debt service. 1.0 = breaking even.',
  });
  if (final.metrics.dscr !== null) {
    impactFindings.push({
      severity: final.metrics.dscr >= final.metrics.dscrTarget ? 'success' : 'warning',
      title: `Debt service coverage ratio: ${final.metrics.dscr.toFixed(2)} by year ${final.yearIndex} (target ${final.metrics.dscrTarget})`,
      detail: 'Net revenue after O&M divided by annual debt service. Lenders typically require 1.2 or better.',
    });
  }
  impactFindings.push({
    severity: final.reserves.closing >= profile.financial.reserves.target ? 'success' : 'info',
    title: `Projected reserves: ${money(final.reserves.closing)} by year ${final.yearIndex}`,
    detail: `Target: ${money(profile.financial.reserves.target)} by year ${profile.financial.reserves.targetYear}.`,
  });
  for (const constraint of constraintsHit) {
    impactFindings.push(
      constraint === 'affordability-cap'
        ? {
            severity: 'warning',
            title: 'Affordability cap limited the target rates',
            detail: 'The ideal structure was scaled down so the average bill stays within the affordability threshold; full cost recovery may take longer.',
          }
        : constraint === 'rate-shock-cap'
          ? {
              severity: 'info',
              title: 'Rate-shock guard is active',
              detail: 'Annual increases were limited by the maximum-annual-increase setting to avoid rate shock.',
            }
          : {
              severity: 'warning',
              title: 'Solvency search hit its iteration limit',
              detail: 'Some years may retain a deficit that rate increases alone (within the shock cap) cannot close.',
            },
    );
  }

  return [
    { horizon: 'year1', title: 'Immediate action (Year 1)', findings: year1Findings },
    { horizon: 'years2to3', title: 'Looking ahead (Years 2-3)', findings: aheadFindings },
    { horizon: 'longTerm', title: 'Financial impact', findings: impactFindings },
  ];
}

/**
 * File import/export: JSON Community Profiles (canonical), a sectioned CSV
 * export of inputs + results, and one-way import of the old tool's CSV.
 */
import {
  migrateProfile,
  fromLegacyCsv,
  type AdvisorResult,
  type CommunityProfile,
  type ScenarioComparison,
  type ScenarioResult,
} from '../../engine';
import { serializeCsv } from '../../engine/migrate/csv';

function download(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function stamp(): string {
  return new Date().toISOString().slice(0, 10);
}

function slug(name: string): string {
  return name.replaceAll(/[^a-z0-9]+/gi, '_').replace(/^_+|_+$/g, '') || 'community';
}

export function exportProfileJson(profile: CommunityProfile): void {
  download(
    `${slug(profile.meta.name)}_profile_${stamp()}.json`,
    JSON.stringify(profile, null, 2),
    'application/json',
  );
}

/** Parse a JSON profile (current or older schema version) or a legacy CSV. */
export function importProfileText(text: string, filename: string): CommunityProfile {
  const trimmed = text.trim();
  if (filename.toLowerCase().endsWith('.csv') || trimmed.includes('===COMMUNITY INFORMATION===')) {
    return fromLegacyCsv(text);
  }
  return migrateProfile(JSON.parse(trimmed));
}

function snapshotRows(label: string, s: ScenarioResult): Array<Array<string | number>> {
  const rows: Array<Array<string | number>> = [
    [`${label}`, ''],
    ['Average Monthly Bill ($)', s.representativeBill.total],
    ['  Base Rate ($)', s.representativeBill.base],
    ['  Add-on Fee ($)', s.representativeBill.addon],
    ...s.representativeBill.tierCharges.map((t) => [
      `  Tier ${t.tierIndex + 1} (${t.gallons} gal @ $${t.rate}/kgal)`,
      t.cost,
    ]),
    ['Bill as % of MHI', (s.affordability.pctOfMHI * 100).toFixed(3)],
    ['Bill as % of Poverty Income', (s.affordability.povertyPctOfIncome * 100).toFixed(3)],
    ['Annual Revenue ($)', s.revenue.total],
    ['Annual Revenue Need ($)', s.revenueNeed.net],
    ['Revenue Gap ($)', s.gap],
    ['Cost Recovery (%)', s.metrics.costRecoveryPct.toFixed(2)],
    ['Operating Ratio', s.metrics.operatingRatio.toFixed(3)],
    ['Debt Service Coverage Ratio', s.metrics.dscr === null ? 'n/a' : s.metrics.dscr.toFixed(3)],
    ['Operating Cost ($)', s.revenueNeed.operatingCost],
    ['Total Debt Service ($)', s.revenueNeed.totalDebtService],
    ['Infrastructure Funding ($)', s.revenueNeed.infrastructureFunding],
    ['Grants ($)', s.revenueNeed.grants],
    ['Water Lost (gallons/yr)', Math.round(s.waterLoss.lostGal)],
    ['Water Loss Value ($/yr)', s.waterLoss.retailValueOfLoss],
    ['Bill Comparison', ''],
    ['Usage (gallons)', 'Monthly Bill ($)', '% of MHI', 'Status'],
    ...s.billComparison.map((row) => [
      row.usage,
      row.bill.toFixed(2),
      (row.pctOfMHI * 100).toFixed(3),
      row.category,
    ]),
    [],
  ];
  return rows;
}

export function exportCsv(
  profile: CommunityProfile,
  results: ScenarioComparison | null,
  advisor: AdvisorResult | null,
): void {
  const rows: Array<Array<string | number>> = [];
  const p = profile;

  rows.push(['===COMMUNITY PROFILE (JSON is the canonical format; use Export JSON to re-import)===', '']);
  rows.push(['Community Name', p.meta.name]);
  rows.push(['Median Household Income ($)', p.demographics.medianHouseholdIncome]);
  rows.push(['Poverty Level Income ($)', p.demographics.povertyIncomeThreshold]);
  rows.push(['% Households Below Poverty', p.demographics.pctBelowPoverty]);
  rows.push(['Other Monthly Utility Bill ($)', p.demographics.otherMonthlyUtilityBill ?? '']);
  rows.push(['Water Loss (% of production)', p.system.waterLossPct]);
  rows.push([]);

  rows.push(['===CUSTOMER CLASSES===', '']);
  rows.push(['Name', 'Kind', 'Outside City', 'Customers', 'Avg Monthly Usage (gal)']);
  for (const cls of p.customerClasses) {
    rows.push([cls.name, cls.kind, cls.outsideCityLimits ? 'yes' : 'no', cls.customerCount, cls.avgMonthlyUsage]);
  }
  rows.push([]);

  rows.push(['===FINANCIAL INFORMATION===', '']);
  rows.push(['Annual Operating Cost ($)', p.financial.operatingCost]);
  rows.push(['Existing Annual Debt Payment ($)', p.financial.existingDebt.annualPayment]);
  rows.push(['Remaining Years on Existing Debt', p.financial.existingDebt.remainingYears]);
  rows.push(['Infrastructure Replacement Cost ($)', p.financial.infrastructure.replacementCost]);
  rows.push(['Asset Lifespan (Years)', p.financial.infrastructure.assetLifespanYears]);
  rows.push(['Infrastructure Funding Method', p.financial.infrastructure.fundingMethod]);
  rows.push(['Starting Reserve Balance ($)', p.financial.reserves.startingBalance]);
  rows.push(['Target Reserve ($)', p.financial.reserves.target]);
  rows.push(['Target Year to Achieve Reserve', p.financial.reserves.targetYear]);
  rows.push(['Reserve Interest Rate (%)', p.financial.reserves.interestPct]);
  rows.push(['Include Infrastructure Funding in Revenue Need', String(p.financial.reserves.includeInRevenueNeed)]);
  rows.push(['Projection Period (years)', p.financial.projectionYears]);
  rows.push(['Inflation Rate (%)', p.financial.inflationPct]);
  rows.push(['Customer Growth Rate (%)', p.financial.customerGrowthPct]);
  rows.push([]);

  rows.push(['===LOANS & DEBT===', '']);
  rows.push(['Name', 'Amount ($)', 'Interest Rate (%)', 'Term (years)', 'Start Year']);
  for (const l of p.financial.loans) rows.push([l.name, l.amount, l.interestPct, l.termYears, l.startYear]);
  rows.push([]);
  rows.push(['===CAPITAL PROJECTS===', '']);
  rows.push(['Name', 'Cost ($)', 'Project Year', 'Funding Source']);
  for (const pr of p.financial.projects) rows.push([pr.name, pr.cost, pr.year, pr.funding]);
  rows.push([]);
  rows.push(['===GRANTS & SUBSIDIES===', '']);
  rows.push(['Name', 'Amount ($)', 'Year']);
  for (const g of p.financial.grants) rows.push([g.name, g.amount, g.year]);
  rows.push([]);

  for (const [title, rs] of [
    ['===CURRENT RATE STRUCTURE===', p.rates.current],
    ['===WHAT-IF RATE STRUCTURE===', p.rates.whatIf],
  ] as const) {
    rows.push([title, '']);
    rows.push(['Base Rate ($)', rs.baseRate]);
    rows.push(['Add-on Fee ($)', rs.addonFee]);
    rs.tiers.forEach((tier, i) => {
      rows.push([`Tier ${i + 1} Limit (gallons)`, tier.upTo ?? 'unlimited']);
      rows.push([`Tier ${i + 1} Rate ($ per 1,000 gallons)`, tier.rate]);
    });
    rows.push([]);
  }

  if (results) {
    rows.push(['===WHAT-IF COMPARISON RESULTS===', '']);
    rows.push(...snapshotRows('CURRENT RATE STRUCTURE ANALYSIS', results.current));
    rows.push(...snapshotRows('WHAT-IF SCENARIO ANALYSIS', results.whatIf));
  }

  if (advisor) {
    rows.push(['===FINANCIAL ADVISOR PROJECTION===', '']);
    rows.push([
      'Year', 'Base Rate ($)', 'Add-on Fee ($)',
      ...advisor.idealRates.tiers.map((_, i) => `Tier ${i + 1} Rate`),
      'Revenue ($)', 'Revenue Need ($)', 'Gap ($)', 'Reserve Balance ($)', 'Debt Service ($)', '% of MHI',
    ]);
    for (const y of advisor.transition) {
      rows.push([
        y.yearIndex,
        y.rates.baseRate,
        y.rates.addonFee,
        ...y.rates.tiers.map((t) => t.rate),
        Math.round(y.revenue),
        Math.round(y.revenueNeed),
        Math.round(y.gap),
        Math.round(y.reserves.closing),
        Math.round(y.debtService.total),
        (y.affordability.pctOfMHI * 100).toFixed(2),
      ]);
    }
  }

  download(`${slug(p.meta.name)}_data_${stamp()}.csv`, serializeCsv(rows), 'text/csv');
}

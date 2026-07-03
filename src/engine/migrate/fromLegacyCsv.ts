/**
 * One-way import of the OLD tool's sectioned CSV export
 * (===COMMUNITY INFORMATION=== ... ===WHAT-IF SCENARIO RATE STRUCTURE===).
 * Only input sections are read; result sections are recomputed by the engine.
 */
import type { CommunityProfile } from '../schema/profile';
import { parseCsv } from './csv';
import { fromLegacyState, type LegacyState, type LegacyTier } from './fromLegacyState';

export class LegacyCsvError extends Error {}

const num = (v: string | undefined): number | undefined => {
  if (v === undefined || v.trim() === '') return undefined;
  const n = Number.parseFloat(v.replaceAll('$', '').replaceAll(',', ''));
  return Number.isFinite(n) ? n : undefined;
};

function parseTierRows(
  rows: Array<[string, string]>,
): { baseRate?: number; addonFee?: number; tiers: LegacyTier[] } {
  const out: { baseRate?: number; addonFee?: number; tiers: LegacyTier[] } = { tiers: [] };
  const tierAt = (n: number): LegacyTier => {
    while (out.tiers.length < n) out.tiers.push({ enabled: false, limit: 9999999, rate: 0 });
    return out.tiers[n - 1];
  };
  for (const [label, value] of rows) {
    if (label === 'Base Rate ($)') out.baseRate = num(value);
    else if (label === 'Add-on Fee ($)') out.addonFee = num(value);
    else {
      const m = label.match(/^Tier (\d+) (Enabled|Limit \(gallons\)|Rate \(\$ per 1,000 gallons\))$/);
      if (!m) continue;
      const tier = tierAt(Number.parseInt(m[1], 10));
      if (m[2] === 'Enabled') tier.enabled = value.trim().toLowerCase() === 'true';
      else if (m[2] === 'Limit (gallons)') tier.limit = num(value) ?? 9999999;
      else tier.rate = num(value) ?? 0;
    }
  }
  return out;
}

export function fromLegacyCsv(csvText: string): CommunityProfile {
  const rows = parseCsv(csvText);
  const sections = new Map<string, Array<string[]>>();
  let currentSection: string | null = null;
  for (const row of rows) {
    const first = (row[0] ?? '').trim();
    if (first.startsWith('===') && first.endsWith('===')) {
      currentSection = first.replaceAll('=', '').trim().toUpperCase();
      sections.set(currentSection, []);
      continue;
    }
    if (currentSection && row.some((c) => c.trim() !== '')) {
      sections.get(currentSection)!.push(row);
    }
  }

  if (!sections.has('COMMUNITY INFORMATION')) {
    throw new LegacyCsvError(
      'This does not look like a water calculator CSV export (missing ===COMMUNITY INFORMATION=== section).',
    );
  }

  const kv = (section: string): Map<string, string> => {
    const map = new Map<string, string>();
    for (const row of sections.get(section) ?? []) {
      if (row[0]) map.set(row[0].trim(), (row[1] ?? '').trim());
    }
    return map;
  };

  const community = kv('COMMUNITY INFORMATION');
  const system = kv('SYSTEM INFORMATION');
  const financial = kv('FINANCIAL INFORMATION');

  const loansRows = (sections.get('LOANS & DEBT') ?? []).filter((r) => r[0] !== 'Name');
  const projectRows = (sections.get('CAPITAL PROJECTS') ?? []).filter((r) => r[0] !== 'Name');
  const grantRows = (sections.get('GRANTS & SUBSIDIES') ?? []).filter((r) => r[0] !== 'Name');

  const currentRates = parseTierRows(
    (sections.get('CURRENT RATE STRUCTURE') ?? []).map((r) => [r[0] ?? '', r[1] ?? '']),
  );
  const futureRates = parseTierRows(
    (sections.get('WHAT-IF SCENARIO RATE STRUCTURE') ?? []).map((r) => [r[0] ?? '', r[1] ?? '']),
  );
  if (currentRates.tiers.filter((t) => t.enabled).length === 0) {
    throw new LegacyCsvError('The CSV has no enabled tiers in the current rate structure.');
  }
  // The old export omits the last tier's limit; ensure enabled tiers stay contiguous.
  let seenDisabled = false;
  for (const tier of currentRates.tiers.concat(futureRates.tiers)) {
    if (!tier.enabled) seenDisabled = true;
    else if (seenDisabled) tier.enabled = false;
  }

  const legacy: LegacyState = {
    communityName: community.get('Community Name') || 'Imported community',
    medianIncome: num(community.get('Median Household Income ($)')) ?? 0,
    povertyIncome: num(community.get('Poverty Level Income ($)')) ?? 0,
    belowPovertyPercent: num(community.get('% Households Below Poverty')),
    customerCount: num(system.get('Current Number of Customers (Accounts)')) ?? 0,
    avgMonthlyUsage: num(system.get('Current Average Monthly Usage per Customer (gallons)')) ?? 0,
    waterLossPercent: num(system.get('Water Loss Percentage')),
    operatingCost: num(financial.get('Current Yearly Cost to Operate Water System ($)')) ?? 0,
    debtPayments: num(financial.get('Current Annual Debt Payments ($)')),
    debtTerm: num(financial.get('Remaining Years on Existing Debt')),
    infrastructureCost: num(financial.get('Current Estimated Cost to Replace Aging Infrastructure ($)')),
    interestRate: num(financial.get('Current Interest Rate on Reserves (%)')),
    assetLifespan: num(financial.get('Asset Lifespan (Years)')),
    projectionPeriod: num(financial.get('Projection Period (years)')),
    inflationRate: num(financial.get('Annual O&M Inflation Rate (%)')),
    customerGrowthRate: num(financial.get('Annual Customer Growth Rate (%)')),
    interestAdjustment: num(financial.get('Annual Interest Rate Adjustment (%)')),
    targetReserve: num(financial.get('Target Reserve Amount ($)')),
    targetYear: num(financial.get('Target Year to Achieve Reserve')),
    includeReserveInRevenue: financial.get('Include Reserve in Revenue Needs')?.toLowerCase() !== 'false',
    loans: loansRows.map((r) => ({
      name: r[0] ?? '',
      amount: num(r[1]) ?? 0,
      interest: num(r[2]) ?? 0,
      term: num(r[3]) ?? 20,
      year: num(r[4]) ?? 0,
    })),
    projects: projectRows.map((r) => ({
      name: r[0] ?? '',
      cost: num(r[1]) ?? 0,
      year: num(r[2]) ?? 0,
      funding: (r[3] ?? 'reserves').trim().toLowerCase(),
    })),
    grants: grantRows.map((r) => ({
      name: r[0] ?? '',
      amount: num(r[1]) ?? 0,
      year: num(r[2]) ?? 0,
    })),
    currentBaseRate: currentRates.baseRate ?? 0,
    currentAddonFee: currentRates.addonFee ?? 0,
    currentTiers: currentRates.tiers,
    futureBaseRate: futureRates.baseRate ?? currentRates.baseRate ?? 0,
    futureAddonFee: futureRates.addonFee ?? currentRates.addonFee ?? 0,
    futureTiers: futureRates.tiers.some((t) => t.enabled) ? futureRates.tiers : currentRates.tiers,
  };

  const profile = fromLegacyState(legacy);
  profile.meta.notes = 'Imported from a legacy water calculator CSV export.';
  return profile;
}

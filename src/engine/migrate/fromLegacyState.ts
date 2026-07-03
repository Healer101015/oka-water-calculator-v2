/**
 * Convert the OLD tool's appState-shaped input data into a CommunityProfile.
 *
 * Used by the golden-master tests (fixtures carry the old appState inputs)
 * and by the legacy CSV importer. Choices here deliberately reproduce the old
 * tool's numbers:
 *  - single residential customer class (the old tool had no classes)
 *  - straight-line infrastructure funding (the old What-If engine's method)
 *  - starting reserve balance 0 (the old tool had no input for it)
 *  - project loans priced at the old "interestRate" input over assetLifespan
 *    (the old engine's implicit defaults)
 */
import type { CommunityProfile, Loan, CapitalProject, Grant, RateStructure } from '../schema/profile';
import { CommunityProfileSchema } from '../schema/profile';

export interface LegacyTier {
  enabled: boolean;
  limit: number;
  rate: number;
}

export interface LegacyState {
  communityName: string;
  medianIncome: number;
  povertyIncome: number;
  belowPovertyPercent?: number;
  customerCount: number;
  avgMonthlyUsage: number;
  waterLossPercent?: number;
  compareUsageLevels?: number[];
  operatingCost: number;
  debtPayments?: number;
  debtTerm?: number;
  infrastructureCost?: number;
  interestRate?: number;
  assetLifespan?: number;
  projectionPeriod?: number;
  inflationRate?: number;
  customerGrowthRate?: number;
  interestAdjustment?: number;
  targetReserve?: number;
  targetYear?: number;
  includeReserveInRevenue?: boolean;
  loans?: Array<{ name: string; amount: number; interest: number; term: number; year?: number }>;
  projects?: Array<{ name: string; cost: number; year: number; funding?: string }>;
  grants?: Array<{ name: string; amount: number; year: number }>;
  currentBaseRate: number;
  currentAddonFee: number;
  currentTiers: LegacyTier[];
  futureBaseRate: number;
  futureAddonFee: number;
  futureTiers: LegacyTier[];
}

/** Old 4-slot {enabled, limit} tiers -> contiguous RateTier[]; last enabled tier unlimited. */
export function convertLegacyTiers(tiers: LegacyTier[]): RateStructure['tiers'] {
  const enabled = tiers.filter((t) => t.enabled);
  if (enabled.length === 0) return [{ upTo: null, rate: 0 }];
  return enabled.map((t, i) => ({
    upTo: i === enabled.length - 1 ? null : t.limit,
    rate: t.rate,
  }));
}

export function fromLegacyState(legacy: LegacyState): CommunityProfile {
  const interestRate = legacy.interestRate ?? 3.5;
  const assetLifespan = legacy.assetLifespan ?? 40;

  const loans: Loan[] = (legacy.loans ?? []).map((l, i) => ({
    id: `loan-${i + 1}`,
    name: l.name || `Loan ${i + 1}`,
    amount: l.amount,
    interestPct: l.interest,
    termYears: l.term > 0 ? l.term : 20,
    startYear: Math.max(0, Math.round(l.year ?? 0)),
  }));

  const projects: CapitalProject[] = (legacy.projects ?? []).map((p, i) => ({
    id: `project-${i + 1}`,
    name: p.name || `Project ${i + 1}`,
    cost: p.cost,
    year: Math.max(0, Math.round(p.year)),
    funding: p.funding === 'loan' ? 'loan' : p.funding === 'grant' ? 'grant' : 'reserves',
    // Reproduce the old engine's implicit project-loan pricing.
    loanInterestPct: interestRate,
    loanTermYears: assetLifespan > 0 ? assetLifespan : 20,
  }));

  const grants: Grant[] = (legacy.grants ?? []).map((g, i) => ({
    id: `grant-${i + 1}`,
    name: g.name || `Grant ${i + 1}`,
    amount: g.amount,
    year: Math.max(0, Math.round(g.year)),
  }));

  const profile: CommunityProfile = CommunityProfileSchema.parse({
    schemaVersion: 1,
    meta: { name: legacy.communityName || 'Imported community', source: 'import' },
    demographics: {
      medianHouseholdIncome: legacy.medianIncome,
      povertyIncomeThreshold: legacy.povertyIncome,
      pctBelowPoverty: legacy.belowPovertyPercent ?? 0,
    },
    system: {
      waterLossPct: legacy.waterLossPercent ?? 0,
      compareUsageLevels: legacy.compareUsageLevels ?? [2000, 5000, 10000],
    },
    customerClasses: [
      {
        id: 'residential',
        name: 'Residential',
        kind: 'residential',
        outsideCityLimits: false,
        customerCount: legacy.customerCount,
        avgMonthlyUsage: legacy.avgMonthlyUsage,
      },
    ],
    financial: {
      operatingCost: legacy.operatingCost,
      existingDebt: {
        annualPayment: legacy.debtPayments ?? 0,
        remainingYears: legacy.debtTerm ?? 20,
      },
      projectionYears: legacy.projectionPeriod ?? 15,
      infrastructure: {
        replacementCost: legacy.infrastructureCost ?? 0,
        assetLifespanYears: assetLifespan,
        fundingMethod: 'straight-line',
      },
      reserves: {
        startingBalance: 0,
        target: legacy.targetReserve ?? 0,
        targetYear: legacy.targetYear ?? 10,
        interestPct: interestRate,
        includeInRevenueNeed: legacy.includeReserveInRevenue ?? true,
      },
      inflationPct: legacy.inflationRate ?? 2.5,
      customerGrowthPct: legacy.customerGrowthRate ?? 0,
      interestAdjustmentPct: legacy.interestAdjustment ?? 0,
      projects,
      loans,
      grants,
    },
    rates: {
      current: {
        baseRate: legacy.currentBaseRate,
        addonFee: legacy.currentAddonFee,
        tiers: convertLegacyTiers(legacy.currentTiers),
      },
      whatIf: {
        baseRate: legacy.futureBaseRate,
        addonFee: legacy.futureAddonFee,
        tiers: convertLegacyTiers(legacy.futureTiers),
      },
    },
  });

  return profile;
}

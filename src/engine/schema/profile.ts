/**
 * Community Profile schema — the single source of truth for the domain model.
 *
 * These Zod schemas validate every profile the engine sees (form input, JSON
 * import, URL deep links, legacy CSV migration) and are exported to
 * public/schema/community-profile.v1.schema.json as the published integration
 * contract for future systems (Power Pages, case management).
 */
import { z } from 'zod';

// ------------------------------------------------------------------ rates

export const RateTierSchema = z.object({
  /** Cumulative monthly ceiling in gallons; null = unlimited (last tier only). */
  upTo: z.number().positive().nullable(),
  /** Dollars per 1,000 gallons within this tier. */
  rate: z.number().min(0),
});

export const RateStructureSchema = z
  .object({
    /** Fixed monthly charge ($). */
    baseRate: z.number().min(0),
    /** Fixed monthly add-on/infrastructure fee ($). */
    addonFee: z.number().min(0),
    /** Ordered volumetric tiers. At least one; only the last may be unlimited. */
    tiers: z.array(RateTierSchema).min(1),
  })
  .superRefine((rs, ctx) => {
    for (let i = 0; i < rs.tiers.length; i++) {
      const tier = rs.tiers[i];
      const isLast = i === rs.tiers.length - 1;
      if (tier.upTo === null && !isLast) {
        ctx.addIssue({ code: 'custom', path: ['tiers', i, 'upTo'], message: 'Only the last tier may be unlimited (upTo: null).' });
      }
      if (!isLast && tier.upTo !== null && i > 0) {
        const prev = rs.tiers[i - 1].upTo;
        if (prev !== null && tier.upTo <= prev) {
          ctx.addIssue({ code: 'custom', path: ['tiers', i, 'upTo'], message: 'Tier limits must be strictly increasing.' });
        }
      }
    }
  });

// -------------------------------------------------------- customer classes

export const CustomerClassKindSchema = z.enum([
  'residential',
  'commercial',
  'industrial',
  'wholesale',
  'institutional',
  'other',
]);

export const UsageHistogramBinSchema = z.object({
  /** Midpoint monthly usage of the bin, gallons. */
  usage: z.number().min(0),
  /** Share of the class's customers in this bin (0..1). Shares should sum to 1. */
  share: z.number().min(0).max(1),
});

export const CustomerClassSchema = z.object({
  /** Stable slug used for cross-references. */
  id: z.string().min(1),
  name: z.string().min(1),
  kind: CustomerClassKindSchema,
  outsideCityLimits: z.boolean().default(false),
  customerCount: z.number().min(0),
  /** Average monthly usage per customer, gallons. */
  avgMonthlyUsage: z.number().min(0),
  /**
   * Optional usage distribution. When present, volumetric revenue integrates
   * over the bins instead of pricing every customer at the average — more
   * accurate for tiered rates (tier charges are convex in usage).
   */
  usageDistribution: z.array(UsageHistogramBinSchema).optional(),
  /** Multipliers applied to the shared rate structure (e.g. outside-city 1.5x). */
  rateMultipliers: z
    .object({
      base: z.number().min(0).default(1),
      addon: z.number().min(0).default(1),
      volumetric: z.number().min(0).default(1),
    })
    .optional(),
  /** Full per-class rate structure (e.g. wholesale contract). Wins over multipliers. */
  rateOverride: RateStructureSchema.optional(),
});

// ------------------------------------------------------- financial inputs

export const CapitalProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  cost: z.number().min(0),
  /** Projection year (0 = current year) the project is built. */
  year: z.int().min(0),
  funding: z.enum(['reserves', 'loan', 'grant']),
  /** Loan terms when funding = 'loan'. Defaults applied by the engine if absent. */
  loanTermYears: z.number().positive().optional(),
  loanInterestPct: z.number().min(0).optional(),
});

export const LoanSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().min(0),
  interestPct: z.number().min(0),
  termYears: z.number().positive(),
  /** Projection year the loan payments begin (0 = already in repayment). */
  startYear: z.int().min(0),
});

export const GrantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  amount: z.number().min(0),
  year: z.int().min(0),
});

/**
 * A planned change to the annual operating budget: "second operator from
 * year 2, +$62,000", "leak-repair contract savings, −$18,000 years 1–5".
 * Amounts are in year-0 dollars and inflate with the base O&M.
 */
export const BudgetChangeSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  /** Change to annual O&M in year-0 dollars; negative = savings. */
  annualAmount: z.number(),
  /** First projection year the change applies (0 = already in effect). */
  startYear: z.int().min(0),
  /** Optional last year the change applies (inclusive); absent = permanent. */
  endYear: z.int().min(0).optional(),
});

export const FinancialInputsSchema = z.object({
  /** Annual operations & maintenance cost, year-0 dollars. */
  operatingCost: z.number().min(0),
  /** Planned multi-year changes to the operating budget. */
  budgetChanges: z.array(BudgetChangeSchema).default([]),
  existingDebt: z.object({
    annualPayment: z.number().min(0).default(0),
    remainingYears: z.number().min(0).default(20),
  }),
  projectionYears: z.int().min(1).max(50).default(15),
  infrastructure: z.object({
    replacementCost: z.number().min(0),
    assetLifespanYears: z.number().min(0),
    /**
     * 'sinking-fund': level annual deposit earning interest that reaches the
     * replacement cost at end of lifespan (default for new profiles).
     * 'straight-line': replacementCost / lifespan (legacy behavior).
     */
    fundingMethod: z.enum(['sinking-fund', 'straight-line']).default('sinking-fund'),
  }),
  reserves: z.object({
    /** Reserve fund balance today. The old tool always assumed 0. */
    startingBalance: z.number().default(0),
    target: z.number().min(0).default(0),
    targetYear: z.int().min(0).default(10),
    /** Annual earnings rate on positive reserve balances, %. */
    interestPct: z.number().min(0).default(0),
    includeInRevenueNeed: z.boolean().default(true),
  }),
  /** Annual O&M / cost inflation, %. */
  inflationPct: z.number().min(0).max(25).default(2.5),
  customerGrowthPct: z.number().min(-10).max(25).default(0),
  /** Linear annual drift added to loan/reserve interest rates, pct-points/yr. */
  interestAdjustmentPct: z.number().min(-5).max(5).default(0),
  projects: z.array(CapitalProjectSchema).default([]),
  loans: z.array(LoanSchema).default([]),
  grants: z.array(GrantSchema).default([]),
});

// ------------------------------------------------------- advisor settings

export const AdvisorSettingsSchema = z.object({
  /** Affordability threshold as % of MHI (EPA guidance: 2.5). */
  epaThresholdPct: z.number().positive().max(20).default(2.5),
  /** 'combined' includes demographics.otherMonthlyUtilityBill in the affordability cap. */
  affordabilityBasis: z.enum(['water-only', 'combined']).default('water-only'),
  /** Rate-shock guard: max increase for any component per year, %. */
  maxAnnualIncreasePct: z.number().positive().max(100).default(12),
  minAnnualIncreasePctWhileInDeficit: z.number().min(0).max(100).default(2),
  revenueSplit: z
    .object({
      basePct: z.number().min(0).max(100).default(30),
      addonPct: z.number().min(0).max(100).default(20),
      volumetricPct: z.number().min(0).max(100).default(50),
    })
    .default({ basePct: 30, addonPct: 20, volumetricPct: 50 }),
  /** One multiplier per recommended tier; length sets the tier count. */
  tierMultipliers: z.array(z.number().positive()).min(1).default([1.0, 1.5, 2.5, 4.0]),
  /** Tier limits as fractions of avg usage; length must be tierMultipliers.length - 1. */
  tierLimitFactors: z.array(z.number().positive()).default([0.5, 1.2, 2.5]),
  solvency: z
    .object({
      maxIterations: z.int().positive().default(200),
      stepPct: z.number().positive().default(0.5),
    })
    .default({ maxIterations: 200, stepPct: 0.5 }),
  targets: z
    .object({
      operatingRatio: z.number().positive().default(1.25),
      dscr: z.number().positive().default(1.2),
    })
    .default({ operatingRatio: 1.25, dscr: 1.2 }),
});

// ------------------------------------------------------- community profile

export const DemographicsSchema = z.object({
  medianHouseholdIncome: z.number().positive(),
  povertyIncomeThreshold: z.number().positive(),
  pctBelowPoverty: z.number().min(0).max(100).default(0),
  /** Avg monthly non-water utility bill (sewer, etc.) for combined-utilities affordability. */
  otherMonthlyUtilityBill: z.number().min(0).optional(),
});

export const SystemInfoSchema = z.object({
  /** Water lost as a % of PRODUCTION (industry standard). */
  waterLossPct: z.number().min(0).max(75).default(0),
  /** Usage levels (gal/mo) for the bill-comparison table. */
  compareUsageLevels: z.array(z.number().positive()).default([2000, 5000, 10000]),
});

export const CommunityProfileSchema = z.object({
  schemaVersion: z.literal(1),
  meta: z.object({
    name: z.string().min(1),
    state: z.string().optional(),
    createdAt: z.string().optional(),
    source: z.enum(['manual', 'preset', 'import', 'powerpages']).optional(),
    notes: z.string().optional(),
  }),
  demographics: DemographicsSchema,
  system: SystemInfoSchema,
  customerClasses: z.array(CustomerClassSchema).min(1),
  financial: FinancialInputsSchema,
  rates: z.object({
    current: RateStructureSchema,
    whatIf: RateStructureSchema,
  }),
  advisorSettings: AdvisorSettingsSchema.optional(),
});

// ------------------------------------------------------------------ types

export type RateTier = z.infer<typeof RateTierSchema>;
export type RateStructure = z.infer<typeof RateStructureSchema>;
export type CustomerClassKind = z.infer<typeof CustomerClassKindSchema>;
export type UsageHistogramBin = z.infer<typeof UsageHistogramBinSchema>;
export type CustomerClass = z.infer<typeof CustomerClassSchema>;
export type CapitalProject = z.infer<typeof CapitalProjectSchema>;
export type Loan = z.infer<typeof LoanSchema>;
export type Grant = z.infer<typeof GrantSchema>;
export type BudgetChange = z.infer<typeof BudgetChangeSchema>;
export type FinancialInputs = z.infer<typeof FinancialInputsSchema>;
export type AdvisorSettings = z.infer<typeof AdvisorSettingsSchema>;
export type Demographics = z.infer<typeof DemographicsSchema>;
export type SystemInfo = z.infer<typeof SystemInfoSchema>;
export type CommunityProfile = z.infer<typeof CommunityProfileSchema>;

/** Advisor settings with all defaults applied. */
export const DEFAULT_ADVISOR_SETTINGS: AdvisorSettings = AdvisorSettingsSchema.parse({});

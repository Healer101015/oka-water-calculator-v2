/**
 * Engine output types. These are computed, never imported, so they are plain
 * TypeScript interfaces rather than Zod schemas.
 */
import type { Loan, RateStructure } from './profile';

// ------------------------------------------------------------------ trace

/** A single explained computation step, rendered by the UI's Show Math mode. */
export interface TraceNode {
  id: string;
  label: string;
  /** Human-readable formula with {placeholders}, e.g. "bill / (MHI / 12)". */
  formula: string;
  /** Placeholder name -> substituted value. */
  inputs: Record<string, number | string>;
  result: number;
  children?: TraceNode[];
}

// ---------------------------------------------------------------- billing

export interface TierCharge {
  tierIndex: number;
  gallons: number;
  /** $ per 1,000 gal applied in this tier. */
  rate: number;
  cost: number;
}

export interface BillBreakdown {
  usage: number;
  base: number;
  addon: number;
  tierCharges: TierCharge[];
  volumetric: number;
  total: number;
}

// ---------------------------------------------------------------- revenue

export interface RevenueSplit {
  base: number;
  addon: number;
  /** Annual volumetric revenue attributed to each tier index. */
  volumetricByTier: number[];
  volumetric: number;
  total: number;
  /** base + addon */
  fixed: number;
  /** = volumetric */
  variable: number;
}

export interface ClassRevenue {
  classId: string;
  className: string;
  customerCount: number;
  /** Bill for this class's average customer at its effective rates. */
  avgBill: BillBreakdown;
  revenue: RevenueSplit;
}

// ---------------------------------------------------------- affordability

export type AffordabilityCategory = 'affordable' | 'moderate' | 'burdensome';
export type PovertyCategory = 'affordable' | 'moderate' | 'high';

export interface AffordabilityResult {
  monthlyBill: number;
  /** Water bill as a fraction of monthly MHI (0.025 = 2.5%). */
  pctOfMHI: number;
  category: AffordabilityCategory;
  /** Present when demographics.otherMonthlyUtilityBill is set. */
  combined?: {
    totalUtilityBill: number;
    pctOfMHI: number;
    category: AffordabilityCategory;
  };
  /** Bill as a fraction of monthly poverty-threshold income. */
  povertyPctOfIncome: number;
  povertyCategory: PovertyCategory;
}

// --------------------------------------------------------- sustainability

export type CostRecoveryLabel = 'full' | 'near' | 'partial' | 'gap';

export interface SustainabilityMetrics {
  /** Total revenue / (O&M + debt service). Target >= 1.25. */
  operatingRatio: number;
  operatingRatioTarget: number;
  /** (Revenue - O&M) / debt service. null when there is no debt. Target >= 1.2. */
  dscr: number | null;
  dscrTarget: number;
  reserveAdequacy: {
    balance: number;
    target: number;
    /** balance / target; Infinity-safe (1 when target is 0). */
    pctOfTarget: number;
    onTrackForTargetYear: boolean;
  };
  /** Revenue / net revenue need * 100 (the old tool's "revenue percentage"). */
  costRecoveryPct: number;
  costRecoveryLabel: CostRecoveryLabel;
}

// ------------------------------------------------------------- water loss

export interface WaterLossResult {
  /** Total annual billed volume across classes, gallons. */
  billedGal: number;
  /** Grossed-up production volume, gallons. */
  producedGal: number;
  lostGal: number;
  /** Lost volume valued at the system's average retail rate ($/kgal). */
  retailValueOfLoss: number;
  /** retailValueOfLoss / total annual revenue. */
  pctOfRevenue: number;
}

// ------------------------------------------------------------- snapshots

export interface RevenueNeedBreakdown {
  operatingCost: number;
  existingDebtService: number;
  loanDebtService: number;
  projectDebtService: number;
  totalDebtService: number;
  infrastructureFunding: number;
  grants: number;
  /** O&M + debt + (infrastructure if included) - grants, floored at 0 for need. */
  net: number;
}

export interface BillComparisonRow {
  usage: number;
  bill: number;
  pctOfMHI: number;
  category: AffordabilityCategory;
}

/** Single-year snapshot of one rate structure. */
export interface ScenarioResult {
  /** Year the snapshot is priced for (0 = current, 1 = what-if year). */
  analysisYear: number;
  perClass: ClassRevenue[];
  /** The representative (first residential, else first) class's average bill. */
  representativeBill: BillBreakdown;
  revenue: RevenueSplit;
  revenueNeed: RevenueNeedBreakdown;
  /** revenue.total - revenueNeed.net */
  gap: number;
  affordability: AffordabilityResult;
  metrics: SustainabilityMetrics;
  waterLoss: WaterLossResult;
  billComparison: BillComparisonRow[];
  trace?: TraceNode[];
}

export interface KeyMetricDelta {
  key: string;
  label: string;
  current: number;
  whatIf: number;
  delta: number;
  /** 'currency' | 'percent' | 'ratio' | 'number' — presentation hint. */
  format: 'currency' | 'percent' | 'ratio' | 'number';
  /** Whether an increase is good (revenue) or bad (bill). */
  higherIsBetter: boolean | null;
}

// ------------------------------------------------------------ projections

export interface ProjectionYear {
  yearIndex: number;
  rates: RateStructure;
  customersByClass: Record<string, number>;
  totalCustomers: number;
  operatingCost: number;
  debtService: {
    existing: number;
    loans: number;
    projectLoans: number;
    total: number;
  };
  infrastructureFunding: number;
  grants: number;
  capitalSpend: number;
  capitalFromReserves: number;
  newLoans: Loan[];
  revenue: number;
  revenueNeed: number;
  gap: number;
  reserves: {
    opening: number;
    interestEarned: number;
    closing: number;
  };
  affordability: AffordabilityResult;
  metrics: SustainabilityMetrics;
}

export interface ScenarioComparison {
  current: ScenarioResult;
  whatIf: ScenarioResult;
  deltas: KeyMetricDelta[];
  /** Multi-year projection: year 0 at current rates, years >= 1 at what-if rates. */
  projection: ProjectionYear[];
}

// ---------------------------------------------------------------- advisor

export type AdvisorConstraint =
  | 'affordability-cap'
  | 'rate-shock-cap'
  | 'solvency-max-iterations';

export interface AdvisorFinding {
  severity: 'info' | 'success' | 'warning' | 'danger';
  title: string;
  detail: string;
  /** Optional metric value the finding is about, for UI emphasis. */
  value?: string;
}

export interface AdvisorRecommendationGroup {
  horizon: 'year1' | 'years2to3' | 'longTerm';
  title: string;
  findings: AdvisorFinding[];
}

export interface AdvisorResult {
  idealRates: RateStructure;
  transition: ProjectionYear[];
  recommendations: AdvisorRecommendationGroup[];
  constraintsHit: AdvisorConstraint[];
}

/**
 * App store (Zustand) + recompute pipeline.
 *
 * The profile is the single serializable source of truth. Any profile change
 * marks results stale immediately (drives the stale spinner) and schedules a
 * debounced engine evaluation; the advisor recomputes on a longer debounce so
 * keystrokes never block the main results (same UX contract as the old tool's
 * 150ms/700ms split).
 */
import { create } from 'zustand';
import {
  advise,
  evaluate,
  type AdvisorResult,
  type CommunityProfile,
  type ScenarioComparison,
} from '../../engine';

export type Mode = 'guided' | 'advanced';

export interface ToastMessage {
  id: number;
  title: string;
  body: string;
  variant: 'success' | 'danger' | 'info';
}

interface AppState {
  profile: CommunityProfile;
  results: ScenarioComparison | null;
  advisor: AdvisorResult | null;
  resultsStale: boolean;
  advisorStale: boolean;
  computeError: string | null;
  mode: Mode;
  wizardStep: number;
  showMath: boolean;
  helpOpen: boolean;
  toasts: ToastMessage[];

  /** Clone-mutate-set; keeps the profile immutable for selector equality. */
  updateProfile: (mutate: (draft: CommunityProfile) => void) => void;
  /** Replace the whole profile (preset/import/deep-link). */
  loadProfile: (profile: CommunityProfile, announcement?: string) => void;
  setMode: (mode: Mode) => void;
  setWizardStep: (step: number) => void;
  setShowMath: (on: boolean) => void;
  setHelpOpen: (open: boolean) => void;
  pushToast: (toast: Omit<ToastMessage, 'id'>) => void;
  dismissToast: (id: number) => void;
}

const RESULTS_DEBOUNCE_MS = 120;
const ADVISOR_DEBOUNCE_MS = 650;

let resultsTimer: ReturnType<typeof setTimeout> | undefined;
let advisorTimer: ReturnType<typeof setTimeout> | undefined;
let toastId = 0;

function computeResults(profile: CommunityProfile) {
  try {
    const results = evaluate(profile, { trace: useAppStore.getState().showMath });
    useAppStore.setState({ results, resultsStale: false, computeError: null });
  } catch (err) {
    useAppStore.setState({
      resultsStale: false,
      computeError: err instanceof Error ? err.message : String(err),
    });
  }
}

function computeAdvisor(profile: CommunityProfile) {
  try {
    const advisor = advise(profile);
    useAppStore.setState({ advisor, advisorStale: false });
  } catch {
    useAppStore.setState({ advisor: null, advisorStale: false });
  }
}

function scheduleRecompute(profile: CommunityProfile, immediate = false) {
  useAppStore.setState({ resultsStale: true, advisorStale: true });
  clearTimeout(resultsTimer);
  clearTimeout(advisorTimer);
  if (immediate) {
    computeResults(profile);
    computeAdvisor(profile);
    return;
  }
  resultsTimer = setTimeout(() => computeResults(profile), RESULTS_DEBOUNCE_MS);
  advisorTimer = setTimeout(() => computeAdvisor(profile), ADVISOR_DEBOUNCE_MS);
}

/** Minimal always-valid fallback used until the Ada preset loads. */
export const FALLBACK_PROFILE: CommunityProfile = {
  schemaVersion: 1,
  meta: { name: 'New community', source: 'manual' },
  demographics: { medianHouseholdIncome: 45000, povertyIncomeThreshold: 27750, pctBelowPoverty: 15 },
  system: { waterLossPct: 10, compareUsageLevels: [2000, 5000, 10000] },
  customerClasses: [
    {
      id: 'residential',
      name: 'Residential',
      kind: 'residential',
      outsideCityLimits: false,
      customerCount: 1000,
      avgMonthlyUsage: 5000,
    },
  ],
  financial: {
    operatingCost: 500000,
    budgetChanges: [],
    existingDebt: { annualPayment: 0, remainingYears: 20 },
    projectionYears: 15,
    infrastructure: { replacementCost: 1000000, assetLifespanYears: 40, fundingMethod: 'sinking-fund' },
    reserves: { startingBalance: 0, target: 250000, targetYear: 10, interestPct: 3, includeInRevenueNeed: true },
    inflationPct: 2.5,
    customerGrowthPct: 0,
    interestAdjustmentPct: 0,
    projects: [],
    loans: [],
    grants: [],
  },
  rates: {
    current: { baseRate: 20, addonFee: 0, tiers: [{ upTo: 4000, rate: 5 }, { upTo: null, rate: 6 }] },
    whatIf: { baseRate: 22, addonFee: 0, tiers: [{ upTo: 4000, rate: 5.5 }, { upTo: null, rate: 7 }] },
  },
};

export const useAppStore = create<AppState>((set, get) => ({
  profile: FALLBACK_PROFILE,
  results: null,
  advisor: null,
  resultsStale: true,
  advisorStale: true,
  computeError: null,
  mode: 'guided',
  wizardStep: 0,
  showMath: false,
  helpOpen: false,
  toasts: [],

  updateProfile: (mutate) => {
    const draft = structuredClone(get().profile);
    mutate(draft);
    set({ profile: draft });
    scheduleRecompute(draft);
  },

  loadProfile: (profile, announcement) => {
    set({ profile, wizardStep: 0 });
    scheduleRecompute(profile, true);
    if (announcement) {
      get().pushToast({ title: 'Profile loaded', body: announcement, variant: 'success' });
    }
  },

  setMode: (mode) => set({ mode }),
  setWizardStep: (wizardStep) => set({ wizardStep }),
  setShowMath: (showMath) => {
    set({ showMath });
    // Traces are only collected when Show Math is on; recompute to attach/detach them.
    scheduleRecompute(get().profile, true);
  },
  setHelpOpen: (helpOpen) => set({ helpOpen }),
  pushToast: (toast) => set((s) => ({ toasts: [...s.toasts, { ...toast, id: ++toastId }] })),
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

/** Kick off the first computation for the fallback profile. */
scheduleRecompute(FALLBACK_PROFILE, true);

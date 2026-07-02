/**
 * Golden-master fixture capture harness.
 *
 * Loads the OLD water calculator's calculation scripts (from the sibling
 * oka-water-calculator repo) into a vm sandbox with a stubbed DOM, replays
 * each preset scenario through the same field mapping loadScenario() uses,
 * and dumps the What-If snapshot results, water-loss/poverty results, and
 * Financial Advisor outputs to fixtures/golden/<id>.json.
 *
 * IMPORTANT: scripts are loaded in the same order as the old index.html so
 * that later function declarations override earlier ones exactly as they do
 * in the deployed tool (e.g. rate-recommendations.js's ANNUAL-amortization
 * calculateAnnualLoanPayment overrides calculations.js's monthly version).
 *
 * Usage: node fixtures/capture/harness.mjs [path-to-old-repo]
 */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = dirname(fileURLToPath(import.meta.url));
const oldRepo = process.argv[2] ?? join(here, '..', '..', '..', 'oka-water-calculator');
const outDir = join(here, '..', 'golden');
mkdirSync(outDir, { recursive: true });

// ---------------------------------------------------------------- sandbox
function makeStubElement() {
  return {
    value: '', textContent: '', innerHTML: '', checked: false, disabled: false,
    style: {}, className: '', classList: { add() {}, remove() {}, toggle() {}, contains: () => false },
    setAttribute() {}, getAttribute: () => null, appendChild() {}, removeChild() {},
    addEventListener() {}, dispatchEvent() {}, querySelector: () => null, querySelectorAll: () => [],
    insertRow() { return makeStubElement(); }, insertCell() { return makeStubElement(); },
    getContext: () => null, closest: () => null, dataset: {}, children: [], firstChild: null,
  };
}

function makeSandbox() {
  const sandbox = {
    console: { log() {}, warn() {}, error() {}, info() {}, debug() {} },
    document: {
      addEventListener() {},
      getElementById: () => null,
      querySelector: () => null,
      querySelectorAll: () => [],
      createElement: () => makeStubElement(),
      dispatchEvent() {},
      body: makeStubElement(),
    },
    Event: class Event { constructor(type, opts) { this.type = type; Object.assign(this, opts); } },
    CustomEvent: class CustomEvent { constructor(type, opts) { this.type = type; Object.assign(this, opts); } },
    Chart: class Chart { constructor() {} update() {} destroy() {} },
    bootstrap: undefined,
    setTimeout, clearTimeout,
    Math, JSON, Object, Array, Number, String, Boolean, Map, Set, parseFloat, parseInt, isNaN, isFinite, Infinity, NaN,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  return vm.createContext(sandbox);
}

// Same load order as old index.html (only calculation-relevant files; DOM-only
// files skipped — none of them declare functions that override calc functions).
const SCRIPT_ORDER = ['js/calculations.js', 'js/financial-planning.js', 'js/rate-recommendations.js'];

function loadScripts(ctx) {
  for (const rel of SCRIPT_ORDER) {
    const src = readFileSync(join(oldRepo, rel), 'utf8');
    vm.runInContext(src, ctx, { filename: rel });
  }
  // Display-only helpers defined in DOM-heavy files we don't load (app.js/inputs.js).
  vm.runInContext(
    'var formatNumber = (v) => String(v); var formatCurrency = (v) => String(v); var formatPercentage = (v) => String(v);',
    ctx,
  );
}

// -------------------------------------------------------- default appState
// Verbatim copy of the Ada default from old js/app.js (inputs only).
function adaDefaultState() {
  return {
    communityName: 'Ada, Oklahoma',
    medianIncome: 43500,
    povertyIncome: 27750,
    belowPovertyPercent: 19,
    customerCount: 6200,
    avgMonthlyUsage: 5800,
    waterLossPercent: 22,
    compareUsageLevels: [2000, 5000, 10000],
    operatingCost: 3850000,
    debtPayments: 425000,
    debtTerm: 20,
    infrastructureCost: 14500000,
    interestRate: 3.5,
    assetLifespan: 40,
    projectionPeriod: 15,
    inflationRate: 2.5,
    customerGrowthRate: 0.3,
    interestAdjustment: 0.1,
    targetReserve: 1950000,
    targetYear: 8,
    includeReserveInRevenue: true,
    loans: [{ name: 'Water Treatment Plant Upgrade', amount: 2500000, interest: 3.2, term: 25, year: 0 }],
    projects: [{ name: 'Distribution Pipeline Replacement', cost: 1200000, year: 3, funding: 'loan' }],
    grants: [{ name: 'Rural Water Infrastructure Grant', amount: 750000, year: 2 }],
    currentBaseRate: 18.5,
    currentAddonFee: 7.25,
    currentTiers: [
      { enabled: true, limit: 4000, rate: 5.2 },
      { enabled: true, limit: 10000, rate: 5.8 },
      { enabled: false, limit: 15000, rate: 6.25 },
      { enabled: false, limit: 9999999, rate: 8.75 },
    ],
    futureBaseRate: 18.5,
    futureAddonFee: 7.25,
    futureTiers: [
      { enabled: true, limit: 3000, rate: 5.5 },
      { enabled: true, limit: 7000, rate: 7.2 },
      { enabled: false, limit: 15000, rate: 11.5 },
      { enabled: false, limit: 9999999, rate: 15.75 },
    ],
    currentResults: {}, futureResults: {},
    projectionResults: {}, waterLossResults: {}, povertyResults: {},
    recommendationSettings: null, rateRecommendations: null,
  };
}

// Mirror of old loadScenario()'s appState field mapping (scenarios.js:767-952).
// Fields loadScenario does NOT set (debtTerm, includeReserveInRevenue,
// compare levels beyond scenario's) keep the Ada default, exactly as in the tool.
function applyScenario(state, s) {
  state.communityName = s.communityName;
  state.medianIncome = s.medianIncome;
  state.povertyIncome = s.povertyIncome;
  state.belowPovertyPercent = s.belowPovertyPercent;
  state.customerCount = Number(s.customerCount || 0);
  state.avgMonthlyUsage = Number(s.avgMonthlyUsage || 0);
  state.waterLossPercent = s.waterLossPercent;
  state.compareUsageLevels = [...s.compareUsageLevels];
  state.operatingCost = Number(s.operatingCost || 0);
  state.debtPayments = Number(s.debtPayments || 0);
  state.infrastructureCost = Number(s.infrastructureCost || 0);
  state.interestRate = s.interestRate;
  state.assetLifespan = s.assetLifespan;
  state.projectionPeriod = s.projectionPeriod;
  state.inflationRate = s.inflationRate;
  state.customerGrowthRate = s.customerGrowthRate;
  state.interestAdjustment = s.interestAdjustment;
  state.targetReserve = Number(s.targetReserve || 0);
  state.targetYear = s.targetYear;
  state.currentBaseRate = s.currentRates.baseRate;
  state.currentAddonFee = s.currentRates.addonFee;
  state.futureBaseRate = s.futureRates.baseRate;
  state.futureAddonFee = s.futureRates.addonFee;
  state.currentTiers = s.currentRates.tiers.map((t) => ({ enabled: t.enabled, limit: Number(t.limit), rate: Number(t.rate) }));
  state.futureTiers = s.futureRates.tiers.map((t) => ({ enabled: t.enabled, limit: Number(t.limit), rate: Number(t.rate) }));
  state.loans = s.loans.map((l) => ({
    name: l.name,
    amount: Number(l.amount || l.principal || 0),
    interest: Number(l.interestRate !== undefined ? l.interestRate : (l.interest || l.rate || 0)),
    term: Number(l.term || 0),
    year: Number(l.year || 0),
  }));
  state.projects = s.projects.map((p) => ({
    name: p.name, cost: Number(p.cost || 0), year: Number(p.year || 0),
    funding: p.fundingSource || p.funding || 'reserves',
  }));
  state.grants = s.grants.map((g) => ({ name: g.name, amount: Number(g.amount || 0), year: Number(g.year || 0) }));
}

// ------------------------------------------------- read predefinedScenarios
function readScenarios() {
  const ctx = makeSandbox();
  const src = readFileSync(join(oldRepo, 'js/scenarios.js'), 'utf8');
  // appState referenced by scenarios.js top-level? Provide one just in case.
  vm.runInContext('var appState = {};', ctx);
  vm.runInContext(src, ctx, { filename: 'js/scenarios.js' });
  return vm.runInContext('predefinedScenarios', ctx);
}

// ----------------------------------------------------------------- capture
function captureScenario(id, scenario) {
  const ctx = makeSandbox();
  const state = adaDefaultState();
  if (scenario) applyScenario(state, scenario);
  vm.runInContext('var appState;', ctx);
  ctx.appState = state;
  loadScripts(ctx);

  const run = (code) => vm.runInContext(code, ctx);
  run('clearTierBreakdownCache && clearTierBreakdownCache();');
  run('calculateCurrentRateStructure();');
  run('calculateFutureRateStructure();');
  run('updateWaterLossAndPovertyAnalysis();');
  run('var __ideal = generateIdealTargetRateStructure();');
  run('var __projection = __ideal ? generateFinancialProjection(__ideal) : null;');

  const pick = (expr) => JSON.parse(JSON.stringify(run(expr) ?? null));
  return {
    id,
    capturedAt: new Date().toISOString(),
    inputs: JSON.parse(JSON.stringify({ ...state, currentResults: undefined, futureResults: undefined, projectionResults: undefined, waterLossResults: undefined, povertyResults: undefined, recommendationSettings: undefined, rateRecommendations: undefined })),
    currentResults: pick('appState.currentResults'),
    futureResults: pick('appState.futureResults'),
    waterLossResults: pick('appState.waterLossResults'),
    advisor: { idealRates: pick('__ideal'), projection: pick('__projection') },
  };
}

const scenarios = readScenarios();
const ids = Object.keys(scenarios);
console.log('Found scenarios:', ids.join(', '));

const all = [['ada_default', null], ...ids.map((id) => [id, scenarios[id]])];
for (const [id, scenario] of all) {
  try {
    const fixture = captureScenario(id, scenario);
    writeFileSync(join(outDir, `${id}.json`), JSON.stringify(fixture, null, 2));
    console.log(`captured ${id}: currentBill=${fixture.currentResults?.totalBill?.toFixed?.(2)} futureBill=${fixture.futureResults?.totalBill?.toFixed?.(2)} advisorYears=${fixture.advisor.projection?.length ?? 0}`);
  } catch (err) {
    console.error(`FAILED ${id}:`, err.message);
  }
}

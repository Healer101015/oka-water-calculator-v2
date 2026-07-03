/**
 * Guided mode: a six-step wizard for community users. Required fields are
 * validated per step; everything else keeps sensible defaults. Values entered
 * in Advanced mode are never lost — this view simply doesn't show them all.
 */
import { useEffect, useRef, type ReactNode } from 'react';
import { representativeClass } from '../../../engine';
import { computeBill } from '../../../engine';
import { money } from '../../format';
import { useAppStore } from '../../state/store';
import { NumberField, SliderField, TextField } from '../common/fields';
import { ClassesPanel } from '../panels/ClassesPanel';
import { PlanningPanel } from '../panels/PlanningPanel';
import { CurrentRatesPanel, WhatIfRatesPanel } from '../panels/RatesPanel';
import { ResultsTabs } from '../results/ResultsTabs';
import { Disclosure } from './Disclosure';

interface StepDef {
  title: string;
  why: string;
  isComplete: (p: ReturnType<typeof useAppStore.getState>['profile']) => boolean;
}

export const WIZARD_STEPS: StepDef[] = [
  {
    title: 'Your community',
    why: 'Affordability is measured against what households here actually earn. Census QuickFacts has both numbers if you don’t know them.',
    isComplete: (p) => p.meta.name.trim() !== '' && p.demographics.medianHouseholdIncome > 0,
  },
  {
    title: 'Your customers',
    why: 'The number of accounts and how much water they use determine how much revenue any rate structure produces.',
    isComplete: (p) => p.customerClasses[0].customerCount > 0 && p.customerClasses[0].avgMonthlyUsage > 0,
  },
  {
    title: 'Your costs',
    why: 'Sustainable rates must cover what it really costs to run the system — operations, existing debt, and water lost to leaks.',
    isComplete: (p) => p.financial.operatingCost > 0,
  },
  {
    title: 'Your future',
    why: 'Pipes and plants wear out. Setting aside a little every year beats a crisis loan later. If you already have savings, enter them — the projection starts from there.',
    isComplete: () => true,
  },
  {
    title: 'Your current rates',
    why: 'This is what customers pay today: a fixed monthly charge plus a price per 1,000 gallons that can step up through tiers.',
    isComplete: (p) => p.rates.current.tiers.some((t) => t.rate > 0) || p.rates.current.baseRate > 0,
  },
  {
    title: 'Results',
    why: '',
    isComplete: () => true,
  },
];

function StepShell({ step, children }: { step: number; children: ReactNode }) {
  const def = WIZARD_STEPS[step];
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    headingRef.current?.focus();
  }, [step]);
  return (
    <div className="row g-3">
      <div className={def.why ? 'col-lg-8' : 'col-12'}>
        <h2 className="h4" tabIndex={-1} ref={headingRef}>
          Step {step + 1} of {WIZARD_STEPS.length}: {def.title}
        </h2>
        {children}
      </div>
      {def.why && (
        <div className="col-lg-4">
          <div className="card bg-body-tertiary border-0">
            <div className="card-body">
              <h3 className="h6">Why we ask</h3>
              <p className="small mb-0">{def.why}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function Wizard() {
  const step = useAppStore((s) => s.wizardStep);
  const setStep = useAppStore((s) => s.setWizardStep);
  const profile = useAppStore((s) => s.profile);
  const update = useAppStore((s) => s.updateProfile);

  const rep = representativeClass(profile.customerClasses);
  const repIndex = profile.customerClasses.indexOf(rep);
  const canNext = WIZARD_STEPS[step].isComplete(profile);

  return (
    <div>
      <nav aria-label="Wizard progress" className="mb-3">
        <div className="progress" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={WIZARD_STEPS.length} aria-label={`Step ${step + 1} of ${WIZARD_STEPS.length}`}>
          <div className="progress-bar" style={{ width: `${((step + 1) / WIZARD_STEPS.length) * 100}%` }}>
            {step + 1} / {WIZARD_STEPS.length}
          </div>
        </div>
      </nav>

      {step === 0 && (
        <StepShell step={0}>
          <TextField label="Community or system name" required value={profile.meta.name} onChange={(v) => update((d) => void (d.meta.name = v))} />
          <NumberField
            label="Median household income"
            prefix="$"
            required
            min={1}
            value={profile.demographics.medianHouseholdIncome}
            onChange={(v) => update((d) => void (d.demographics.medianHouseholdIncome = v))}
            help="Look it up: census.gov QuickFacts → your town → 'Median household income'."
          />
          <SliderField
            label="Households below the poverty line"
            suffix="%"
            min={0}
            max={100}
            value={profile.demographics.pctBelowPoverty}
            onChange={(v) => update((d) => void (d.demographics.pctBelowPoverty = v))}
            help="Also on Census QuickFacts. An estimate is fine."
          />
          <Disclosure summary="More options (poverty threshold, other utility bills)">
            <NumberField
              label="Poverty level income threshold"
              prefix="$"
              min={1}
              value={profile.demographics.povertyIncomeThreshold}
              onChange={(v) => update((d) => void (d.demographics.povertyIncomeThreshold = v))}
              help="Defaults to the federal poverty guideline for a family of four."
            />
            <NumberField
              label="Typical monthly bill for other utilities (sewer, trash)"
              prefix="$"
              min={0}
              value={profile.demographics.otherMonthlyUtilityBill ?? 0}
              onChange={(v) => update((d) => void (d.demographics.otherMonthlyUtilityBill = v > 0 ? v : undefined))}
              help="Optional — lets the tool show affordability the way the EPA measures it, across all utilities."
            />
          </Disclosure>
        </StepShell>
      )}

      {step === 1 && (
        <StepShell step={1}>
          <NumberField
            label="Number of water service accounts"
            required
            min={1}
            value={rep.customerCount}
            onChange={(v) => update((d) => void (d.customerClasses[repIndex].customerCount = v))}
          />
          <NumberField
            label="Average monthly water use per account"
            suffix="gal"
            required
            min={1}
            value={rep.avgMonthlyUsage}
            onChange={(v) => update((d) => void (d.customerClasses[repIndex].avgMonthlyUsage = v))}
            help="A typical household uses 4,000–6,000 gallons a month."
          />
          <Disclosure summary="I have different customer types (commercial, wholesale, outside city limits)">
            <ClassesPanel />
          </Disclosure>
        </StepShell>
      )}

      {step === 2 && (
        <StepShell step={2}>
          <NumberField
            label="What it costs to run the water system each year"
            prefix="$"
            required
            min={0}
            value={profile.financial.operatingCost}
            onChange={(v) => update((d) => void (d.financial.operatingCost = v))}
            help="Salaries, power, chemicals, repairs — the annual operations & maintenance budget."
          />
          <div className="row">
            <div className="col-md-6">
              <NumberField
                label="Annual payments on existing debt"
                prefix="$"
                min={0}
                value={profile.financial.existingDebt.annualPayment}
                onChange={(v) => update((d) => void (d.financial.existingDebt.annualPayment = v))}
                help="Enter 0 if the system is debt-free."
              />
            </div>
            <div className="col-md-6">
              <NumberField
                label="Years left on that debt"
                min={0}
                value={profile.financial.existingDebt.remainingYears}
                onChange={(v) => update((d) => void (d.financial.existingDebt.remainingYears = v))}
              />
            </div>
          </div>
          <SliderField
            label="Water lost to leaks and breaks (% of production)"
            suffix="%"
            min={0}
            max={50}
            value={profile.system.waterLossPct}
            onChange={(v) => update((d) => void (d.system.waterLossPct = v))}
            help="If you don't know, 15% is a reasonable starting guess for an older system."
          />
        </StepShell>
      )}

      {step === 3 && (
        <StepShell step={3}>
          <div className="row">
            <div className="col-md-6">
              <NumberField
                label="Cost to replace aging infrastructure"
                prefix="$"
                min={0}
                value={profile.financial.infrastructure.replacementCost}
                onChange={(v) => update((d) => void (d.financial.infrastructure.replacementCost = v))}
                help="A rough total for pipes, tanks, and plant that will eventually wear out."
              />
            </div>
            <div className="col-md-6">
              <SliderField
                label="How long those assets last"
                suffix=" yrs"
                min={1}
                max={100}
                value={profile.financial.infrastructure.assetLifespanYears}
                onChange={(v) => update((d) => void (d.financial.infrastructure.assetLifespanYears = v))}
              />
            </div>
          </div>
          <NumberField
            label="Money the utility has saved today (reserves)"
            prefix="$"
            value={profile.financial.reserves.startingBalance}
            onChange={(v) => update((d) => void (d.financial.reserves.startingBalance = v))}
            help="The projection starts from this balance — even a big balance can shrink fast if rates don't cover costs."
          />
          <div className="row">
            <div className="col-md-6">
              <NumberField
                label="Savings target"
                prefix="$"
                min={0}
                value={profile.financial.reserves.target}
                onChange={(v) => update((d) => void (d.financial.reserves.target = v))}
                help="Many advisors suggest 3–6 months of operating costs."
              />
            </div>
            <div className="col-md-6">
              <SliderField
                label="Years to reach it"
                min={1}
                max={50}
                value={profile.financial.reserves.targetYear}
                onChange={(v) => update((d) => void (d.financial.reserves.targetYear = v))}
              />
            </div>
          </div>
          <Disclosure summary="I have planned projects, loans, or grants">
            <PlanningPanel />
          </Disclosure>
        </StepShell>
      )}

      {step === 4 && (
        <StepShell step={4}>
          <CurrentRatesPanel />
        </StepShell>
      )}

      {step === 5 && (
        <StepShell step={5}>
          <p className="lead">
            Here's what the numbers say about {profile.meta.name}
            {profile.rates.whatIf ? '' : ''} — and what a rate change would do.
          </p>
          <Disclosure summary="Try a change (edit the What-If rate structure)">
            <WhatIfRatesPanel />
          </Disclosure>
          <div className="mt-3">
            <ResultsTabs />
          </div>
        </StepShell>
      )}

      <div className="d-flex justify-content-between mt-4">
        <button type="button" className="btn btn-outline-secondary" disabled={step === 0} onClick={() => setStep(step - 1)}>
          ← Back
        </button>
        {step < WIZARD_STEPS.length - 1 ? (
          <button type="button" className="btn btn-primary" disabled={!canNext} onClick={() => setStep(step + 1)}>
            {step === WIZARD_STEPS.length - 2 ? 'See results →' : 'Next →'}
          </button>
        ) : (
          <button type="button" className="btn btn-outline-primary" onClick={() => setStep(0)}>
            Start over
          </button>
        )}
      </div>
      {!canNext && (
        <p className="text-danger small mt-2" role="alert">
          Please fill in the required fields (marked *) to continue.
        </p>
      )}
      {step === 4 && (
        <p className="text-secondary small mt-2">
          Current sample bill:{' '}
          <strong>{money(computeBill(rep.avgMonthlyUsage, profile.rates.current).total)}</strong> at{' '}
          {rep.avgMonthlyUsage.toLocaleString()} gal/month.
        </p>
      )}
    </div>
  );
}

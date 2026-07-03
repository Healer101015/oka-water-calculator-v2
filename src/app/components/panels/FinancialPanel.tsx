/** Financial inputs: O&M, existing debt, infrastructure, reserves, growth. */
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { CheckField, NumberField, SelectField, SliderField } from '../common/fields';

export function FinancialPanel() {
  const fin = useAppStore((s) => s.profile.financial);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <CollapsibleCard title="Financial information" icon="💵">
      <NumberField
        label="Annual cost to operate the water system (O&M)"
        prefix="$"
        required
        min={0}
        value={fin.operatingCost}
        onChange={(v) => update((d) => void (d.financial.operatingCost = v))}
      />
      <div className="row">
        <div className="col-md-6">
          <NumberField
            label="Current annual debt payments"
            prefix="$"
            min={0}
            value={fin.existingDebt.annualPayment}
            onChange={(v) => update((d) => void (d.financial.existingDebt.annualPayment = v))}
            help="Debt not listed under Loans below."
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Remaining years on existing debt"
            min={0}
            value={fin.existingDebt.remainingYears}
            onChange={(v) => update((d) => void (d.financial.existingDebt.remainingYears = v))}
          />
        </div>
      </div>
      <hr />
      <div className="row">
        <div className="col-md-6">
          <NumberField
            label="Infrastructure replacement cost"
            prefix="$"
            min={0}
            value={fin.infrastructure.replacementCost}
            onChange={(v) => update((d) => void (d.financial.infrastructure.replacementCost = v))}
          />
        </div>
        <div className="col-md-6">
          <SliderField
            label="Asset lifespan"
            suffix=" yrs"
            min={1}
            max={100}
            value={fin.infrastructure.assetLifespanYears}
            onChange={(v) => update((d) => void (d.financial.infrastructure.assetLifespanYears = v))}
          />
        </div>
      </div>
      <SelectField
        label="Infrastructure funding method"
        value={fin.infrastructure.fundingMethod}
        options={[
          { value: 'sinking-fund', label: 'Sinking fund (deposits earn interest; recommended)' },
          { value: 'straight-line', label: 'Straight line (cost ÷ lifespan; matches the old tool)' },
        ]}
        onChange={(v) => update((d) => void (d.financial.infrastructure.fundingMethod = v))}
        help="How the annual set-aside for replacing aging infrastructure is calculated."
      />
      <hr />
      <div className="row">
        <div className="col-md-6">
          <NumberField
            label="Starting reserve balance"
            prefix="$"
            value={fin.reserves.startingBalance}
            onChange={(v) => update((d) => void (d.financial.reserves.startingBalance = v))}
            help='What the utility has in the bank today. Answers "we are sitting on $3M — do we really need a rate increase?"'
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Target reserve fund"
            prefix="$"
            min={0}
            value={fin.reserves.target}
            onChange={(v) => update((d) => void (d.financial.reserves.target = v))}
          />
        </div>
        <div className="col-md-6">
          <SliderField
            label="Years to reach reserve target"
            min={1}
            max={50}
            value={fin.reserves.targetYear}
            onChange={(v) => update((d) => void (d.financial.reserves.targetYear = v))}
          />
        </div>
        <div className="col-md-6">
          <SliderField
            label="Interest earned on reserves"
            suffix="%"
            min={0}
            max={10}
            step={0.1}
            value={fin.reserves.interestPct}
            onChange={(v) => update((d) => void (d.financial.reserves.interestPct = v))}
          />
        </div>
      </div>
      <CheckField
        label="Include infrastructure funding in the annual revenue need"
        checked={fin.reserves.includeInRevenueNeed}
        onChange={(v) => update((d) => void (d.financial.reserves.includeInRevenueNeed = v))}
      />
      <hr />
      <div className="row">
        <div className="col-md-4">
          <SliderField
            label="Projection period"
            suffix=" yrs"
            min={1}
            max={50}
            value={fin.projectionYears}
            onChange={(v) => update((d) => void (d.financial.projectionYears = Math.round(v)))}
          />
        </div>
        <div className="col-md-4">
          <SliderField
            label="Annual O&M inflation"
            suffix="%"
            min={0}
            max={10}
            step={0.1}
            value={fin.inflationPct}
            onChange={(v) => update((d) => void (d.financial.inflationPct = v))}
          />
        </div>
        <div className="col-md-4">
          <SliderField
            label="Annual customer growth"
            suffix="%"
            min={-5}
            max={10}
            step={0.1}
            value={fin.customerGrowthPct}
            onChange={(v) => update((d) => void (d.financial.customerGrowthPct = v))}
          />
        </div>
      </div>
      <SliderField
        label="Annual interest rate drift"
        suffix=" pts/yr"
        min={-2}
        max={2}
        step={0.05}
        value={fin.interestAdjustmentPct}
        onChange={(v) => update((d) => void (d.financial.interestAdjustmentPct = v))}
        help="Linear change applied to the reserve earnings rate each projection year."
      />
    </CollapsibleCard>
  );
}

/** Financial inputs: O&M, budget changes, existing debt, infrastructure, reserves, growth. */
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { CheckField, NumberField, SelectField, SliderField } from '../common/fields';

/**
 * Planned multi-year budget changes: named O&M deltas in year-0 dollars that
 * start in a given projection year (optionally ending). They answer the
 * meeting-notes ask that "future budget changes are not incorporated."
 */
function BudgetChangesEditor() {
  const changes = useAppStore((s) => s.profile.financial.budgetChanges);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <div>
      <h3 className="h6 mb-1">Planned budget changes</h3>
      <p className="text-secondary small mb-2">
        Known future changes to the operating budget — a new hire, a treatment contract, expected
        savings. Amounts are in today&apos;s dollars (negative = savings), apply from the start year,
        and inflate along with the rest of the budget. Leave the end year blank for permanent changes.
      </p>
      {changes.length > 0 && (
        <table className="table table-sm align-middle">
          <thead>
            <tr>
              <th scope="col">Description</th>
              <th scope="col">Amount / year</th>
              <th scope="col">From year</th>
              <th scope="col">Through year</th>
              <th scope="col" className="text-end">
                <span className="visually-hidden">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {changes.map((change, i) => (
              <tr key={change.id}>
                <td>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    aria-label={`Budget change ${i + 1} description`}
                    value={change.name}
                    onChange={(e) => update((d) => void (d.financial.budgetChanges[i].name = e.target.value))}
                  />
                </td>
                <td style={{ minWidth: '8rem' }}>
                  <div className="input-group input-group-sm">
                    <span className="input-group-text">$</span>
                    <input
                      type="number"
                      className="form-control"
                      aria-label={`Budget change ${i + 1} annual amount in dollars`}
                      step={1000}
                      value={change.annualAmount}
                      onChange={(e) => {
                        const n = Number.parseFloat(e.target.value);
                        if (Number.isFinite(n)) update((d) => void (d.financial.budgetChanges[i].annualAmount = n));
                      }}
                    />
                  </div>
                </td>
                <td style={{ maxWidth: '6rem' }}>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    aria-label={`Budget change ${i + 1} start year`}
                    min={0}
                    step={1}
                    value={change.startYear}
                    onChange={(e) => {
                      const n = Number.parseInt(e.target.value, 10);
                      if (Number.isFinite(n) && n >= 0) update((d) => void (d.financial.budgetChanges[i].startYear = n));
                    }}
                  />
                </td>
                <td style={{ maxWidth: '6rem' }}>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    aria-label={`Budget change ${i + 1} end year (blank = permanent)`}
                    min={change.startYear}
                    step={1}
                    placeholder="—"
                    value={change.endYear ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value;
                      update((d) => {
                        const b = d.financial.budgetChanges[i];
                        if (raw === '') {
                          delete b.endYear;
                        } else {
                          const n = Number.parseInt(raw, 10);
                          if (Number.isFinite(n) && n >= b.startYear) b.endYear = n;
                        }
                      });
                    }}
                  />
                </td>
                <td className="text-end">
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    aria-label={`Remove budget change ${i + 1}`}
                    onClick={() => update((d) => void d.financial.budgetChanges.splice(i, 1))}
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        onClick={() =>
          update((d) =>
            void d.financial.budgetChanges.push({
              id: `budget-${Date.now()}`,
              name: 'New budget change',
              annualAmount: 0,
              startYear: 1,
            }),
          )
        }
      >
        + Add budget change
      </button>
    </div>
  );
}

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
      <BudgetChangesEditor />
      <hr />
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

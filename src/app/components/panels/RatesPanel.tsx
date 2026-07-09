/** Rate structure editors: current and What-If, with an unlimited-tier editor. */
import type { RateStructure } from '../../../engine';
import { computeBill, representativeClass } from '../../../engine';
import { money } from '../../format';
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { NumberField } from '../common/fields';

export function TierEditor({
  rates,
  onChange,
}: {
  rates: RateStructure;
  onChange: (mutate: (draft: RateStructure) => void) => void;
}) {
  return (
    <div>
      <div className="row">
        <div className="col-md-6">
          <NumberField
            label="Base rate (fixed monthly charge)"
            prefix="$"
            min={0}
            step={0.25}
            value={rates.baseRate}
            onChange={(v) => onChange((d) => void (d.baseRate = v))}
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Add-on fee (fixed monthly charge)"
            prefix="$"
            min={0}
            step={0.25}
            value={rates.addonFee}
            onChange={(v) => onChange((d) => void (d.addonFee = v))}
          />
        </div>
      </div>
      <table className="table table-sm align-middle">
        <thead>
          <tr>
            <th scope="col">Tier</th>
            <th scope="col">Up to (gal/month)</th>
            <th scope="col">Rate ($ per 1,000 gal)</th>
            <th scope="col" className="text-end">
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {rates.tiers.map((tier, i) => {
            const isLast = i === rates.tiers.length - 1;
            return (
              <tr key={i}>
                <th scope="row">{i + 1}</th>
                <td>
                  {isLast ? (
                    <span className="text-secondary">No limit</span>
                  ) : (
                    <input
                      type="number"
                      className="form-control form-control-sm"
                      aria-label={`Tier ${i + 1} upper limit in gallons`}
                      min={1}
                      value={tier.upTo ?? ''}
                      onChange={(e) => {
                        const n = Number.parseFloat(e.target.value);
                        if (Number.isFinite(n) && n > 0) onChange((d) => void (d.tiers[i].upTo = n));
                      }}
                    />
                  )}
                </td>
                <td>
                  <input
                    type="number"
                    className="form-control form-control-sm"
                    aria-label={`Tier ${i + 1} rate per 1,000 gallons`}
                    min={0}
                    step={0.05}
                    value={tier.rate}
                    onChange={(e) => {
                      const n = Number.parseFloat(e.target.value);
                      if (Number.isFinite(n) && n >= 0) onChange((d) => void (d.tiers[i].rate = n));
                    }}
                  />
                </td>
                <td className="text-end">
                  {rates.tiers.length > 1 && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger"
                      aria-label={`Remove tier ${i + 1}`}
                      onClick={() =>
                        onChange((d) => {
                          d.tiers.splice(i, 1);
                          d.tiers[d.tiers.length - 1].upTo = null;
                        })
                      }
                    >
                      ✕
                    </button>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        onClick={() =>
          onChange((d) => {
            const last = d.tiers[d.tiers.length - 1];
            const prevCeiling = d.tiers.length >= 2 ? (d.tiers[d.tiers.length - 2].upTo ?? 0) : 0;
            last.upTo = prevCeiling > 0 ? prevCeiling * 2 : 5000;
            d.tiers.push({ upTo: null, rate: last.rate });
          })
        }
      >
        + Add tier
      </button>
      <span className="text-secondary small ms-2">As many tiers as your rate ordinance has — no limit.</span>
    </div>
  );
}

function SampleBill({ rates }: { rates: RateStructure }) {
  const profile = useAppStore((s) => s.profile);
  const rep = representativeClass(profile.customerClasses);
  const bill = computeBill(rep.avgMonthlyUsage, rates);
  return (
    <div className="alert alert-light border mt-2 py-2 small mb-0">
      Sample bill at {rep.avgMonthlyUsage.toLocaleString()} gal: <strong>{money(bill.total)}</strong>{' '}
      ({money(bill.base + bill.addon)} fixed + {money(bill.volumetric)} usage)
    </div>
  );
}

export function CurrentRatesPanel() {
  const rates = useAppStore((s) => s.profile.rates.current);
  const update = useAppStore((s) => s.updateProfile);
  return (
    <CollapsibleCard title="Current rate structure" icon="🧾">
      <TierEditor rates={rates} onChange={(mutate) => update((d) => mutate(d.rates.current))} />
      <SampleBill rates={rates} />
    </CollapsibleCard>
  );
}

export function WhatIfRatesPanel() {
  const rates = useAppStore((s) => s.profile.rates.whatIf);
  const update = useAppStore((s) => s.updateProfile);
  return (
    <CollapsibleCard title="What-If rate structure" icon="🔮">
      <p className="text-secondary small">
        Experiment freely — the results section compares this against the current structure. The
        Financial Advisor can also fill this in for you.
      </p>
      <TierEditor rates={rates} onChange={(mutate) => update((d) => mutate(d.rates.whatIf))} />
      <SampleBill rates={rates} />
    </CollapsibleCard>
  );
}

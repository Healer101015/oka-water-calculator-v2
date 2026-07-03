/** Financial planning: capital projects, loans, grants (repeatable entries). */
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { NumberField, SelectField, TextField } from '../common/fields';

export function PlanningPanel() {
  const fin = useAppStore((s) => s.profile.financial);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <CollapsibleCard title="Financial planning (projects, loans, grants)" icon="🏗️" defaultOpen={false}>
      <h3 className="h6">Capital projects</h3>
      <p className="text-secondary small mb-2">
        Tip: if a project is loan-funded and you also list its loan below, give both the same name so the
        payment is not counted twice.
      </p>
      {fin.projects.map((p, i) => (
        <div key={p.id} className="border rounded p-2 mb-2">
          <div className="row g-2 align-items-end">
            <div className="col-md-4">
              <TextField label="Project name" value={p.name} onChange={(v) => update((d) => void (d.financial.projects[i].name = v))} />
            </div>
            <div className="col-md-3">
              <NumberField label="Cost" prefix="$" min={0} value={p.cost} onChange={(v) => update((d) => void (d.financial.projects[i].cost = v))} />
            </div>
            <div className="col-md-2">
              <NumberField label="Year" min={0} value={p.year} onChange={(v) => update((d) => void (d.financial.projects[i].year = Math.round(v)))} />
            </div>
            <div className="col-md-2">
              <SelectField
                label="Funding"
                value={p.funding}
                options={[
                  { value: 'reserves', label: 'Reserves' },
                  { value: 'loan', label: 'Loan' },
                  { value: 'grant', label: 'Grant' },
                ]}
                onChange={(v) => update((d) => void (d.financial.projects[i].funding = v))}
              />
            </div>
            <div className="col-md-1 mb-3">
              <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove project ${p.name}`} onClick={() => update((d) => void d.financial.projects.splice(i, 1))}>
                ✕
              </button>
            </div>
          </div>
          {p.funding === 'loan' && (
            <div className="row g-2">
              <div className="col-md-3">
                <NumberField label="Loan interest" suffix="%" min={0} step={0.1} value={p.loanInterestPct ?? 3} onChange={(v) => update((d) => void (d.financial.projects[i].loanInterestPct = v))} />
              </div>
              <div className="col-md-3">
                <NumberField label="Loan term" suffix="yrs" min={1} value={p.loanTermYears ?? 20} onChange={(v) => update((d) => void (d.financial.projects[i].loanTermYears = v))} />
              </div>
            </div>
          )}
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline-primary btn-sm mb-4"
        onClick={() =>
          update((d) =>
            void d.financial.projects.push({
              id: `project-${Date.now()}`,
              name: `Project ${d.financial.projects.length + 1}`,
              cost: 0,
              year: 1,
              funding: 'reserves',
            }),
          )
        }
      >
        + Add capital project
      </button>

      <h3 className="h6">Loans &amp; debt</h3>
      {fin.loans.map((l, i) => (
        <div key={l.id} className="border rounded p-2 mb-2">
          <div className="row g-2 align-items-end">
            <div className="col-md-3">
              <TextField label="Loan name" value={l.name} onChange={(v) => update((d) => void (d.financial.loans[i].name = v))} />
            </div>
            <div className="col-md-3">
              <NumberField label="Amount" prefix="$" min={0} value={l.amount} onChange={(v) => update((d) => void (d.financial.loans[i].amount = v))} />
            </div>
            <div className="col-md-2">
              <NumberField label="Interest" suffix="%" min={0} step={0.1} value={l.interestPct} onChange={(v) => update((d) => void (d.financial.loans[i].interestPct = v))} />
            </div>
            <div className="col-md-2">
              <NumberField label="Term" suffix="yrs" min={1} value={l.termYears} onChange={(v) => update((d) => void (d.financial.loans[i].termYears = v))} />
            </div>
            <div className="col-md-1">
              <NumberField label="Start yr" min={0} value={l.startYear} onChange={(v) => update((d) => void (d.financial.loans[i].startYear = Math.round(v)))} />
            </div>
            <div className="col-md-1 mb-3">
              <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove loan ${l.name}`} onClick={() => update((d) => void d.financial.loans.splice(i, 1))}>
                ✕
              </button>
            </div>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline-primary btn-sm mb-4"
        onClick={() =>
          update((d) =>
            void d.financial.loans.push({
              id: `loan-${Date.now()}`,
              name: `Loan ${d.financial.loans.length + 1}`,
              amount: 0,
              interestPct: 3,
              termYears: 20,
              startYear: 0,
            }),
          )
        }
      >
        + Add loan
      </button>

      <h3 className="h6">Grants &amp; external funding</h3>
      {fin.grants.map((g, i) => (
        <div key={g.id} className="border rounded p-2 mb-2">
          <div className="row g-2 align-items-end">
            <div className="col-md-5">
              <TextField label="Grant name" value={g.name} onChange={(v) => update((d) => void (d.financial.grants[i].name = v))} />
            </div>
            <div className="col-md-3">
              <NumberField label="Amount" prefix="$" min={0} value={g.amount} onChange={(v) => update((d) => void (d.financial.grants[i].amount = v))} />
            </div>
            <div className="col-md-2">
              <NumberField label="Year" min={0} value={g.year} onChange={(v) => update((d) => void (d.financial.grants[i].year = Math.round(v)))} />
            </div>
            <div className="col-md-1 mb-3">
              <button type="button" className="btn btn-sm btn-outline-danger" aria-label={`Remove grant ${g.name}`} onClick={() => update((d) => void d.financial.grants.splice(i, 1))}>
                ✕
              </button>
            </div>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        onClick={() =>
          update((d) =>
            void d.financial.grants.push({
              id: `grant-${Date.now()}`,
              name: `Grant ${d.financial.grants.length + 1}`,
              amount: 0,
              year: 1,
            }),
          )
        }
      >
        + Add grant
      </button>
    </CollapsibleCard>
  );
}

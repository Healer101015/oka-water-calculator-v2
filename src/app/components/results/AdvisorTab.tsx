/** Financial Advisor tab: recommendation cards, transition table, charts, Apply. */
import type { AdvisorFinding } from '../../../engine';
import {
  AffordabilityChart,
  FinancialProjectionChart,
  RateStructureChart,
  WaterLossChart,
} from '../../charts/charts';
import { money, pct } from '../../format';
import { useAppStore } from '../../state/store';
import { AdvisorSettingsPanel } from '../panels/AdvisorSettingsPanel';
import { StaleIndicator } from '../common/display';

function FindingItem({ finding }: { finding: AdvisorFinding }) {
  const cls = { info: 'primary', success: 'success', warning: 'warning', danger: 'danger' }[finding.severity];
  return (
    <li className="list-group-item d-flex gap-2">
      <span className={`badge text-bg-${cls} align-self-start mt-1`} aria-hidden="true">
        {finding.severity === 'success' ? '✓' : finding.severity === 'danger' ? '✕' : finding.severity === 'warning' ? '!' : 'i'}
      </span>
      <div>
        <div className="fw-semibold">{finding.title}</div>
        <div className="small text-secondary">{finding.detail}</div>
      </div>
    </li>
  );
}

export function AdvisorTab() {
  const advisor = useAppStore((s) => s.advisor);
  const advisorStale = useAppStore((s) => s.advisorStale);
  const profile = useAppStore((s) => s.profile);
  const update = useAppStore((s) => s.updateProfile);
  const pushToast = useAppStore((s) => s.pushToast);

  if (!advisor) {
    return (
      <div className="text-center py-4">
        <StaleIndicator stale label="Preparing recommendations…" />
        {!advisorStale && (
          <p className="text-secondary mt-2">
            The advisor needs a valid community profile (income, customers, usage, operating cost, and at
            least one tier) before it can recommend rates.
          </p>
        )}
      </div>
    );
  }

  const applyToWhatIf = () => {
    update((d) => {
      d.rates.whatIf = structuredClone(advisor.idealRates);
    });
    pushToast({
      title: 'Applied to What-If',
      body: 'The advisor’s long-term target structure is now in the What-If editor. See Bills & Affordability for the comparison.',
      variant: 'success',
    });
  };

  const ideal = advisor.idealRates;

  return (
    <div>
      <div className="d-flex justify-content-between align-items-center mb-2 flex-wrap gap-2">
        <h3 className="h5 mb-0">Recommended rate implementation plan</h3>
        <div className="d-flex align-items-center gap-2">
          <StaleIndicator stale={advisorStale} />
          <button type="button" className="btn btn-primary btn-sm" onClick={applyToWhatIf}>
            Apply target to What-If scenario
          </button>
        </div>
      </div>

      <p className="text-secondary small">
        A rule-based plan (not AI): it derives a long-term target structure that covers the full cost of
        service within the affordability guideline, then steps rates toward it — never raising any
        component faster than the rate-shock guard allows. It is guidance for discussion, not a
        substitute for a certified rate study.
      </p>

      <div className="row g-3 mb-3">
        {advisor.recommendations.map((group) => (
          <div className="col-lg-4" key={group.horizon}>
            <div className="card h-100">
              <div className="card-header fw-semibold">{group.title}</div>
              <ul className="list-group list-group-flush">
                {group.findings.map((f, i) => (
                  <FindingItem key={i} finding={f} />
                ))}
              </ul>
            </div>
          </div>
        ))}
      </div>

      <div className="card mb-3">
        <div className="card-header fw-semibold">Long-term target structure</div>
        <div className="card-body py-2">
          <span className="me-3">Base {money(ideal.baseRate)}/mo</span>
          <span className="me-3">Add-on {money(ideal.addonFee)}/mo (held constant)</span>
          {ideal.tiers.map((t, i) => (
            <span className="me-3" key={i}>
              Tier {i + 1}: {money(t.rate)}/kgal{t.upTo ? ` to ${t.upTo.toLocaleString()} gal` : ' (no limit)'}
            </span>
          ))}
        </div>
      </div>

      <div className="row g-3">
        <div className="col-lg-6">
          <FinancialProjectionChart years={advisor.transition} title="Advisor plan: long-term projection" />
        </div>
        <div className="col-lg-6">
          <RateStructureChart years={advisor.transition} />
        </div>
        <div className="col-lg-6">
          <AffordabilityChart
            years={advisor.transition}
            thresholdPct={profile.advisorSettings?.epaThresholdPct ?? 2.5}
          />
        </div>
        <div className="col-lg-6">
          <WaterLossChart years={advisor.transition} waterLossPct={profile.system.waterLossPct} />
        </div>
      </div>

      <div className="table-responsive mt-3">
        <table className="table table-sm table-striped">
          <caption>Year-by-year financial projection (year 0 = current rates)</caption>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col" className="text-end">Base</th>
              {ideal.tiers.map((_, i) => (
                <th scope="col" className="text-end" key={i}>
                  Tier {i + 1}
                </th>
              ))}
              <th scope="col" className="text-end">Capital</th>
              <th scope="col" className="text-end">Grants</th>
              <th scope="col" className="text-end">Revenue</th>
              <th scope="col" className="text-end">Need</th>
              <th scope="col" className="text-end">Gap</th>
              <th scope="col" className="text-end">Reserves</th>
              <th scope="col" className="text-end">Debt</th>
              <th scope="col" className="text-end">% MHI</th>
            </tr>
          </thead>
          <tbody>
            {advisor.transition.map((y) => (
              <tr key={y.yearIndex}>
                <th scope="row">{y.yearIndex}</th>
                <td className="text-end">{money(y.rates.baseRate)}</td>
                {ideal.tiers.map((_, i) => (
                  <td className="text-end" key={i}>
                    {y.rates.tiers[i] ? money(y.rates.tiers[i].rate) : '—'}
                  </td>
                ))}
                <td className="text-end">{y.capitalSpend ? money(y.capitalSpend, 0) : '—'}</td>
                <td className="text-end">{y.grants ? money(y.grants, 0) : '—'}</td>
                <td className="text-end">{money(y.revenue, 0)}</td>
                <td className="text-end">{money(y.revenueNeed, 0)}</td>
                <td className={`text-end ${y.gap >= 0 ? 'text-success' : 'text-danger'}`}>{money(y.gap, 0)}</td>
                <td className="text-end">{money(y.reserves.closing, 0)}</td>
                <td className="text-end">{money(y.debtService.total, 0)}</td>
                <td className="text-end">{pct(y.affordability.pctOfMHI)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <AdvisorSettingsPanel />
    </div>
  );
}

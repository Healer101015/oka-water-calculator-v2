/** One rate structure's full analysis (mirrored for Current and What-If). */
import type { ScenarioResult } from '../../../engine';
import { gallons, money, pct, ratio } from '../../format';
import { useAppStore } from '../../state/store';
import {
  AffordabilityBadge,
  AffordabilityBar,
  CoverageBar,
  PovertyBadge,
  RecoveryBadge,
  ShowMath,
} from '../common/display';

export function SnapshotPanel({ title, snapshot }: { title: string; snapshot: ScenarioResult }) {
  const thresholdPct = useAppStore((s) => s.profile.advisorSettings?.epaThresholdPct ?? 2.5);
  const bill = snapshot.representativeBill;

  return (
    <div className="card h-100">
      <div className="card-header fw-semibold">{title}</div>
      <div className="card-body">
        <h4 className="h6">Monthly bill breakdown (average customer)</h4>
        <table className="table table-sm">
          <tbody>
            <tr>
              <td>Base rate</td>
              <td className="text-end">{money(bill.base)}</td>
            </tr>
            <tr>
              <td>Add-on fee</td>
              <td className="text-end">{money(bill.addon)}</td>
            </tr>
            {bill.tierCharges
              .filter((t) => t.gallons > 0)
              .map((t) => (
                <tr key={t.tierIndex}>
                  <td>
                    Tier {t.tierIndex + 1} — {gallons(t.gallons)} @ {money(t.rate)}/1,000 gal
                  </td>
                  <td className="text-end">{money(t.cost)}</td>
                </tr>
              ))}
            <tr className="table-active fw-semibold">
              <td>Total monthly bill</td>
              <td className="text-end">{money(bill.total)}</td>
            </tr>
          </tbody>
        </table>

        <h4 className="h6 mt-3 d-flex justify-content-between">
          <span>Affordability</span>
          <AffordabilityBadge category={snapshot.affordability.category} />
        </h4>
        <AffordabilityBar fraction={snapshot.affordability.pctOfMHI} threshold={thresholdPct / 100} />
        <div className="small text-secondary mt-1">
          EPA guideline: {thresholdPct}% of median household income
        </div>
        {snapshot.affordability.combined && (
          <div className="small mt-1">
            Combined with other utilities: <strong>{pct(snapshot.affordability.combined.pctOfMHI)}</strong>{' '}
            <AffordabilityBadge category={snapshot.affordability.combined.category} />
          </div>
        )}

        <h4 className="h6 mt-3 d-flex justify-content-between">
          <span>Revenue status</span>
          <RecoveryBadge label={snapshot.metrics.costRecoveryLabel} />
        </h4>
        <CoverageBar pctValue={snapshot.metrics.costRecoveryPct} />
        <table className="table table-sm mt-2">
          <tbody>
            <tr>
              <td>Annual revenue</td>
              <td className="text-end">{money(snapshot.revenue.total, 0)}</td>
            </tr>
            <tr>
              <td>Annual revenue need</td>
              <td className="text-end">{money(snapshot.revenueNeed.net, 0)}</td>
            </tr>
            <tr className={snapshot.gap >= 0 ? 'table-success' : 'table-danger'}>
              <td>{snapshot.gap >= 0 ? 'Surplus' : 'Revenue gap'}</td>
              <td className="text-end">{money(snapshot.gap, 0)}</td>
            </tr>
          </tbody>
        </table>

        <h4 className="h6 mt-3">Financial planning factors</h4>
        <table className="table table-sm">
          <tbody>
            <tr>
              <td>Operating costs</td>
              <td className="text-end">{money(snapshot.revenueNeed.operatingCost, 0)}</td>
            </tr>
            <tr>
              <td>Debt service</td>
              <td className="text-end">{money(snapshot.revenueNeed.totalDebtService, 0)}</td>
            </tr>
            <tr>
              <td className="ps-4 text-secondary">Existing debt + loans</td>
              <td className="text-end text-secondary">
                {money(snapshot.revenueNeed.existingDebtService + snapshot.revenueNeed.loanDebtService, 0)}
              </td>
            </tr>
            <tr>
              <td className="ps-4 text-secondary">Project loans</td>
              <td className="text-end text-secondary">{money(snapshot.revenueNeed.projectDebtService, 0)}</td>
            </tr>
            <tr>
              <td>Infrastructure funding</td>
              <td className="text-end">{money(snapshot.revenueNeed.infrastructureFunding, 0)}</td>
            </tr>
            <tr>
              <td>Grants (year {snapshot.analysisYear})</td>
              <td className="text-end">−{money(snapshot.revenueNeed.grants, 0)}</td>
            </tr>
          </tbody>
        </table>

        <h4 className="h6 mt-3">Sustainability metrics</h4>
        <table className="table table-sm">
          <tbody>
            <tr>
              <td>Operating ratio (target ≥ {snapshot.metrics.operatingRatioTarget})</td>
              <td className={`text-end ${snapshot.metrics.operatingRatio >= snapshot.metrics.operatingRatioTarget ? 'text-success' : 'text-danger'}`}>
                {ratio(snapshot.metrics.operatingRatio)}
              </td>
            </tr>
            <tr>
              <td>Debt service coverage (target ≥ {snapshot.metrics.dscrTarget})</td>
              <td className={`text-end ${snapshot.metrics.dscr === null ? '' : snapshot.metrics.dscr >= snapshot.metrics.dscrTarget ? 'text-success' : 'text-danger'}`}>
                {ratio(snapshot.metrics.dscr)}
              </td>
            </tr>
          </tbody>
        </table>

        <h4 className="h6 mt-3 d-flex justify-content-between">
          <span>Impact analysis</span>
          <PovertyBadge category={snapshot.affordability.povertyCategory} />
        </h4>
        <table className="table table-sm">
          <tbody>
            <tr>
              <td>Bill as % of poverty-level income</td>
              <td className="text-end">{pct(snapshot.affordability.povertyPctOfIncome)}</td>
            </tr>
            <tr>
              <td>Water lost per year</td>
              <td className="text-end">{gallons(Math.round(snapshot.waterLoss.lostGal))}</td>
            </tr>
            <tr>
              <td>Revenue value of lost water</td>
              <td className="text-end">{money(snapshot.waterLoss.retailValueOfLoss, 0)}</td>
            </tr>
            <tr>
              <td>Loss as % of revenue</td>
              <td className="text-end">{pct(snapshot.waterLoss.pctOfRevenue)}</td>
            </tr>
          </tbody>
        </table>

        <h4 className="h6 mt-3">Bills at different usage levels</h4>
        <table className="table table-sm">
          <thead>
            <tr>
              <th scope="col">Usage</th>
              <th scope="col" className="text-end">Bill</th>
              <th scope="col" className="text-end">% of MHI</th>
              <th scope="col">Status</th>
            </tr>
          </thead>
          <tbody>
            {snapshot.billComparison.map((row) => (
              <tr key={row.usage}>
                <td>{gallons(row.usage)}</td>
                <td className="text-end">{money(row.bill)}</td>
                <td className="text-end">{pct(row.pctOfMHI)}</td>
                <td>
                  <AffordabilityBadge category={row.category} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <ShowMath trace={snapshot.trace} />
      </div>
    </div>
  );
}

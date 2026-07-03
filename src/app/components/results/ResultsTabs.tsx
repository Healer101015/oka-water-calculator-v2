/** The shared results dashboard: headline cards + five tabs. */
import { useState } from 'react';
import { useAppStore } from '../../state/store';
import {
  AffordabilityChart,
  BillImpactBar,
  FinancialProjectionChart,
  RevenueDoughnut,
} from '../../charts/charts';
import { money, pct, pctValue, ratio } from '../../format';
import { StaleIndicator } from '../common/display';
import { AdvisorTab } from './AdvisorTab';
import { DataTab } from './DataTab';
import { HeadlineCards } from './HeadlineCards';
import { SnapshotPanel } from './SnapshotPanel';

type TabId = 'bills' | 'revenue' | 'plan' | 'advisor' | 'data';

const TABS: Array<{ id: TabId; label: string }> = [
  { id: 'bills', label: 'Bills & Affordability' },
  { id: 'revenue', label: 'Revenue' },
  { id: 'plan', label: 'Financial Plan' },
  { id: 'advisor', label: 'Financial Advisor' },
  { id: 'data', label: 'Data' },
];

function DeltasTable() {
  const results = useAppStore((s) => s.results);
  if (!results) return null;
  const fmt = (v: number, format: string) =>
    format === 'currency' ? money(v, 0) : format === 'percent' ? pctValue(v, 2) : format === 'ratio' ? ratio(v) : v.toLocaleString();
  return (
    <div className="card mt-3">
      <div className="card-header fw-semibold">Financial health &amp; affordability comparison</div>
      <div className="table-responsive">
        <table className="table table-sm mb-0">
          <thead>
            <tr>
              <th scope="col">Metric</th>
              <th scope="col" className="text-end">Current</th>
              <th scope="col" className="text-end">What-If</th>
              <th scope="col" className="text-end">Difference</th>
              <th scope="col">Impact</th>
            </tr>
          </thead>
          <tbody>
            {results.deltas.map((d) => {
              const impact =
                d.higherIsBetter === null || d.delta === 0
                  ? { label: 'Neutral', cls: 'text-secondary' }
                  : (d.delta > 0) === d.higherIsBetter
                    ? { label: 'Positive', cls: 'text-success' }
                    : { label: 'Negative', cls: 'text-danger' };
              return (
                <tr key={d.key}>
                  <td>{d.label}</td>
                  <td className="text-end">{fmt(d.current, d.format)}</td>
                  <td className="text-end">{fmt(d.whatIf, d.format)}</td>
                  <td className="text-end">{d.delta >= 0 ? '+' : ''}{fmt(d.delta, d.format)}</td>
                  <td className={impact.cls}>{impact.label}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function ResultsTabs() {
  const results = useAppStore((s) => s.results);
  const resultsStale = useAppStore((s) => s.resultsStale);
  const computeError = useAppStore((s) => s.computeError);
  const profile = useAppStore((s) => s.profile);
  const [tab, setTab] = useState<TabId>('bills');

  if (computeError) {
    return (
      <div className="alert alert-danger">
        <strong>Could not calculate:</strong> {computeError}
      </div>
    );
  }
  if (!results) {
    return (
      <div className="text-center py-5">
        <span className="spinner-border" role="status" aria-label="Calculating" />
      </div>
    );
  }

  const thresholdPct = profile.advisorSettings?.epaThresholdPct ?? 2.5;

  return (
    <section aria-label="Results">
      <HeadlineCards results={results} />
      <ul className="nav nav-tabs" role="tablist">
        {TABS.map((t) => (
          <li className="nav-item" role="presentation" key={t.id}>
            <button
              type="button"
              role="tab"
              aria-selected={tab === t.id}
              className={`nav-link ${tab === t.id ? 'active' : ''}`}
              onClick={() => setTab(t.id)}
            >
              {t.label}
            </button>
          </li>
        ))}
        <li className="ms-auto align-self-center pe-2">
          <StaleIndicator stale={resultsStale} />
        </li>
      </ul>
      <div className="border border-top-0 rounded-bottom p-3 bg-white">
        {tab === 'bills' && (
          <>
            <div className="row g-3">
              <div className="col-lg-6">
                <SnapshotPanel title="Current structure (today)" snapshot={results.current} />
              </div>
              <div className="col-lg-6">
                <SnapshotPanel title="What-If structure" snapshot={results.whatIf} />
              </div>
            </div>
            <div className="mt-3">
              <BillImpactBar current={results.current} whatIf={results.whatIf} />
            </div>
            <DeltasTable />
          </>
        )}
        {tab === 'revenue' && (
          <>
            <div className="row g-3">
              <div className="col-lg-6">
                <RevenueDoughnut title="Current revenue composition" snapshot={results.current} />
              </div>
              <div className="col-lg-6">
                <RevenueDoughnut title="What-If revenue composition" snapshot={results.whatIf} />
              </div>
            </div>
            <div className="row g-3 mt-1">
              <div className="col-lg-6">
                <div className="card"><div className="card-body py-2 small">
                  <strong>Current:</strong> {pct(results.current.revenue.fixed / Math.max(1, results.current.revenue.total))} fixed / {pct(results.current.revenue.variable / Math.max(1, results.current.revenue.total))} usage-based
                </div></div>
              </div>
              <div className="col-lg-6">
                <div className="card"><div className="card-body py-2 small">
                  <strong>What-If:</strong> {pct(results.whatIf.revenue.fixed / Math.max(1, results.whatIf.revenue.total))} fixed / {pct(results.whatIf.revenue.variable / Math.max(1, results.whatIf.revenue.total))} usage-based
                </div></div>
              </div>
            </div>
            {results.whatIf.perClass.length > 1 && (
              <div className="card mt-3">
                <div className="card-header fw-semibold">Revenue by customer class (What-If)</div>
                <div className="table-responsive">
                  <table className="table table-sm mb-0">
                    <thead>
                      <tr>
                        <th scope="col">Class</th>
                        <th scope="col" className="text-end">Accounts</th>
                        <th scope="col" className="text-end">Avg bill</th>
                        <th scope="col" className="text-end">Annual revenue</th>
                      </tr>
                    </thead>
                    <tbody>
                      {results.whatIf.perClass.map((c) => (
                        <tr key={c.classId}>
                          <td>{c.className}</td>
                          <td className="text-end">{c.customerCount.toLocaleString()}</td>
                          <td className="text-end">{money(c.avgBill.total)}</td>
                          <td className="text-end">{money(c.revenue.total, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </>
        )}
        {tab === 'plan' && (
          <>
            <FinancialProjectionChart
              years={results.projection}
              title="What-If projection (year 0 = current rates, later years = What-If rates)"
            />
            <div className="mt-3">
              <AffordabilityChart years={results.projection} thresholdPct={thresholdPct} />
            </div>
            <div className="table-responsive mt-3">
              <table className="table table-sm table-striped">
                <caption className="visually-hidden">Year-by-year What-If projection</caption>
                <thead>
                  <tr>
                    <th scope="col">Year</th>
                    <th scope="col" className="text-end">Customers</th>
                    <th scope="col" className="text-end">Revenue</th>
                    <th scope="col" className="text-end">Need</th>
                    <th scope="col" className="text-end">Gap</th>
                    <th scope="col" className="text-end">Reserves</th>
                    <th scope="col" className="text-end">Debt service</th>
                    <th scope="col" className="text-end">Op. ratio</th>
                    <th scope="col" className="text-end">DSCR</th>
                  </tr>
                </thead>
                <tbody>
                  {results.projection.map((y) => (
                    <tr key={y.yearIndex}>
                      <th scope="row">{y.yearIndex}</th>
                      <td className="text-end">{Math.round(y.totalCustomers).toLocaleString()}</td>
                      <td className="text-end">{money(y.revenue, 0)}</td>
                      <td className="text-end">{money(y.revenueNeed, 0)}</td>
                      <td className={`text-end ${y.gap >= 0 ? 'text-success' : 'text-danger'}`}>{money(y.gap, 0)}</td>
                      <td className="text-end">{money(y.reserves.closing, 0)}</td>
                      <td className="text-end">{money(y.debtService.total, 0)}</td>
                      <td className="text-end">{ratio(y.metrics.operatingRatio)}</td>
                      <td className="text-end">{ratio(y.metrics.dscr)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
        {tab === 'advisor' && <AdvisorTab />}
        {tab === 'data' && <DataTab />}
      </div>
    </section>
  );
}

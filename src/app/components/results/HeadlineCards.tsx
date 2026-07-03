/** Headline metric cards shared by Guided and Advanced modes. */
import type { ScenarioComparison } from '../../../engine';
import { ReserveSparkline } from '../../charts/charts';
import { money, pct } from '../../format';
import { useAppStore } from '../../state/store';
import { AffordabilityBadge, RecoveryBadge, StaleIndicator } from '../common/display';

export function HeadlineCards({ results }: { results: ScenarioComparison }) {
  const stale = useAppStore((s) => s.resultsStale);
  const plain = useAppStore((s) => s.mode) === 'guided';
  const { current, whatIf, projection } = results;
  const aff = whatIf.affordability;

  return (
    <div className="row g-3 mb-3">
      <div className="col-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body py-2">
            <div className="text-secondary small">Average monthly bill (What-If)</div>
            <div className="fs-4 fw-semibold">
              {money(whatIf.representativeBill.total)} <StaleIndicator stale={stale} label="" />
            </div>
            <div className="small text-secondary">now {money(current.representativeBill.total)}</div>
          </div>
        </div>
      </div>
      <div className="col-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body py-2">
            <div className="text-secondary small">Affordability</div>
            <div className="fs-4 fw-semibold">{pct(aff.pctOfMHI)}</div>
            <AffordabilityBadge category={aff.category} />
            {aff.combined && (
              <div className="small text-secondary mt-1">
                {pct(aff.combined.pctOfMHI)} with other utilities
              </div>
            )}
            {plain && (
              <div className="small mt-1">
                {aff.category === 'affordable'
                  ? 'The average bill fits comfortably within the typical household budget.'
                  : aff.category === 'moderate'
                    ? 'The average bill is within the EPA guideline, but approaching it.'
                    : 'The average bill exceeds the EPA affordability guideline.'}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="col-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body py-2">
            <div className="text-secondary small">Cost recovery (What-If)</div>
            <div className="fs-4 fw-semibold">{whatIf.metrics.costRecoveryPct.toFixed(1)}%</div>
            <RecoveryBadge label={whatIf.metrics.costRecoveryLabel} />
            {plain && (
              <div className="small mt-1">
                {whatIf.metrics.costRecoveryPct >= 100
                  ? 'Rates cover the full cost of running and maintaining the system.'
                  : `Rates cover ${whatIf.metrics.costRecoveryPct.toFixed(0)}% of what the system needs each year.`}
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="col-6 col-lg-3">
        <div className="card h-100">
          <div className="card-body py-2">
            <div className="text-secondary small">
              Reserves over {projection.length - 1} years
            </div>
            <ReserveSparkline years={projection} />
            <div className="small text-secondary">
              {money(projection[0].reserves.opening, 0)} → {money(projection[projection.length - 1].reserves.closing, 0)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

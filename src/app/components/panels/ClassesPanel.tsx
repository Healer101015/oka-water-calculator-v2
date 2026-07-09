/**
 * Customer class editor: counts + usage per class, rate multipliers, optional
 * usage distribution (accurate tiered revenue), and optional full per-class
 * rate override (wholesale/contract customers).
 */
import type { CustomerClass, CustomerClassKind, UsageHistogramBin } from '../../../engine';
import { typicalUsage } from '../../../engine';
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { CheckField, NumberField, SelectField, TextField } from '../common/fields';
import { TierEditor } from './RatesPanel';

const KIND_OPTIONS: Array<{ value: CustomerClassKind; label: string }> = [
  { value: 'residential', label: 'Residential' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'industrial', label: 'Industrial' },
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'institutional', label: 'Institutional' },
  { value: 'other', label: 'Other' },
];

/**
 * Editor for a class's usage distribution: rows of (usage, % of accounts).
 * Shares are stored as fractions (0..1) but edited as percentages.
 */
function DistributionEditor({
  bins,
  onChange,
}: {
  bins: UsageHistogramBin[];
  onChange: (mutate: (draft: UsageHistogramBin[]) => void) => void;
}) {
  const totalPct = bins.reduce((s, b) => s + b.share, 0) * 100;
  const sumOk = Math.abs(totalPct - 100) < 0.5;
  return (
    <div className="border rounded p-2 bg-body-tertiary">
      <table className="table table-sm align-middle mb-2">
        <thead>
          <tr>
            <th scope="col">Monthly usage (gal)</th>
            <th scope="col">% of accounts</th>
            <th scope="col" className="text-end">
              <span className="visually-hidden">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {bins.map((bin, i) => (
            <tr key={i}>
              <td>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  aria-label={`Bin ${i + 1} monthly usage in gallons`}
                  min={0}
                  step={100}
                  value={bin.usage}
                  onChange={(e) => {
                    const n = Number.parseFloat(e.target.value);
                    if (Number.isFinite(n) && n >= 0) onChange((d) => void (d[i].usage = n));
                  }}
                />
              </td>
              <td>
                <input
                  type="number"
                  className="form-control form-control-sm"
                  aria-label={`Bin ${i + 1} share of accounts in percent`}
                  min={0}
                  max={100}
                  step={1}
                  value={Math.round(bin.share * 10000) / 100}
                  onChange={(e) => {
                    const n = Number.parseFloat(e.target.value);
                    if (Number.isFinite(n) && n >= 0 && n <= 100) onChange((d) => void (d[i].share = n / 100));
                  }}
                />
              </td>
              <td className="text-end">
                {bins.length > 1 && (
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    aria-label={`Remove bin ${i + 1}`}
                    onClick={() => onChange((d) => void d.splice(i, 1))}
                  >
                    ✕
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="d-flex flex-wrap align-items-center gap-2">
        <button
          type="button"
          className="btn btn-outline-primary btn-sm"
          onClick={() =>
            onChange((d) => {
              const last = d[d.length - 1];
              d.push({ usage: last ? last.usage * 2 : 5000, share: 0 });
            })
          }
        >
          + Add usage group
        </button>
        <span className={`badge ${sumOk ? 'text-bg-success' : 'text-bg-warning'}`}>
          Shares total {totalPct.toFixed(0)}%{sumOk ? '' : ' — will be scaled to 100%'}
        </span>
      </div>
    </div>
  );
}

function ClassEditor({ cls, index }: { cls: CustomerClass; index: number }) {
  const classCount = useAppStore((s) => s.profile.customerClasses.length);
  const currentRates = useAppStore((s) => s.profile.rates.current);
  const update = useAppStore((s) => s.updateProfile);
  const i = index;
  const hasDistribution = !!cls.usageDistribution && cls.usageDistribution.length > 0;
  const hasOverride = !!cls.rateOverride;
  const impliedAvg = typicalUsage(cls);

  return (
    <div className="border rounded p-3 mb-3">
      <div className="d-flex justify-content-between align-items-start">
        <h3 className="h6">{cls.name}</h3>
        {classCount > 1 && (
          <button
            type="button"
            className="btn btn-sm btn-outline-danger"
            onClick={() => update((d) => void d.customerClasses.splice(i, 1))}
          >
            Remove
          </button>
        )}
      </div>
      <div className="row">
        <div className="col-md-6">
          <TextField
            label="Class name"
            value={cls.name}
            onChange={(v) => update((d) => void (d.customerClasses[i].name = v))}
          />
        </div>
        <div className="col-md-6">
          <SelectField
            label="Type"
            value={cls.kind}
            options={KIND_OPTIONS}
            onChange={(v) => update((d) => void (d.customerClasses[i].kind = v))}
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Number of accounts"
            required
            min={0}
            value={cls.customerCount}
            onChange={(v) => update((d) => void (d.customerClasses[i].customerCount = v))}
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Average monthly usage"
            suffix="gal"
            required
            min={0}
            value={cls.avgMonthlyUsage}
            onChange={(v) => update((d) => void (d.customerClasses[i].avgMonthlyUsage = v))}
            help={
              hasDistribution
                ? `Ignored while a usage distribution is on — the distribution implies ${Math.round(impliedAvg).toLocaleString()} gal.`
                : undefined
            }
          />
        </div>
      </div>
      <CheckField
        label="Outside city limits"
        checked={cls.outsideCityLimits}
        onChange={(v) => update((d) => void (d.customerClasses[i].outsideCityLimits = v))}
      />

      <CheckField
        label="Enter a usage distribution (more accurate for tiered rates)"
        checked={hasDistribution}
        onChange={(v) =>
          update((d) => {
            const c = d.customerClasses[i];
            if (v) {
              c.usageDistribution = [
                { usage: Math.max(0, Math.round(c.avgMonthlyUsage * 0.5)), share: 0.5 },
                { usage: Math.round(c.avgMonthlyUsage * 1.5), share: 0.5 },
              ];
            } else {
              delete c.usageDistribution;
            }
          })
        }
        help="Tier charges grow faster than usage, so pricing everyone at the average understates or overstates revenue. Enter groups of accounts at different usage levels — even 3–4 groups beat a single average."
      />
      {hasDistribution && cls.usageDistribution && (
        <div className="mb-3">
          <DistributionEditor
            bins={cls.usageDistribution}
            onChange={(mutate) =>
              update((d) => {
                const dist = d.customerClasses[i].usageDistribution;
                if (dist) mutate(dist);
              })
            }
          />
        </div>
      )}

      <CheckField
        label="This class has its own rate structure (contract / wholesale rates)"
        checked={hasOverride}
        onChange={(v) =>
          update((d) => {
            const c = d.customerClasses[i];
            if (v) {
              c.rateOverride = structuredClone(currentRates);
              delete c.rateMultipliers;
            } else {
              delete c.rateOverride;
            }
          })
        }
        help="A custom structure replaces the shared rates entirely — this class's rates stay fixed and do NOT follow the What-If scenario (typical for contract customers)."
      />
      {hasOverride && cls.rateOverride ? (
        <div className="border rounded p-2 bg-body-tertiary mb-2">
          <TierEditor
            rates={cls.rateOverride}
            onChange={(mutate) =>
              update((d) => {
                const rd = d.customerClasses[i].rateOverride;
                if (rd) mutate(rd);
              })
            }
          />
        </div>
      ) : (
        <div className="row">
          <div className="col-4">
            <NumberField
              label="Base rate multiplier"
              step={0.05}
              min={0}
              value={cls.rateMultipliers?.base ?? 1}
              onChange={(v) =>
                update((d) => {
                  const c = d.customerClasses[i];
                  c.rateMultipliers = { base: v, addon: c.rateMultipliers?.addon ?? 1, volumetric: c.rateMultipliers?.volumetric ?? 1 };
                })
              }
            />
          </div>
          <div className="col-4">
            <NumberField
              label="Add-on multiplier"
              step={0.05}
              min={0}
              value={cls.rateMultipliers?.addon ?? 1}
              onChange={(v) =>
                update((d) => {
                  const c = d.customerClasses[i];
                  c.rateMultipliers = { base: c.rateMultipliers?.base ?? 1, addon: v, volumetric: c.rateMultipliers?.volumetric ?? 1 };
                })
              }
            />
          </div>
          <div className="col-4">
            <NumberField
              label="Volumetric multiplier"
              step={0.05}
              min={0}
              value={cls.rateMultipliers?.volumetric ?? 1}
              onChange={(v) =>
                update((d) => {
                  const c = d.customerClasses[i];
                  c.rateMultipliers = { base: c.rateMultipliers?.base ?? 1, addon: c.rateMultipliers?.addon ?? 1, volumetric: v };
                })
              }
              help="E.g. 1.5 charges this class 50% more per 1,000 gal than the shared rates."
            />
          </div>
        </div>
      )}
    </div>
  );
}

export function ClassesPanel() {
  const classes = useAppStore((s) => s.profile.customerClasses);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <CollapsibleCard title="Customer classes" icon="👥">
      <p className="text-secondary small">
        Most systems start with a single residential class. Add classes for commercial, wholesale, or
        outside-city customers with different counts, usage, or rates.
      </p>
      {classes.map((cls, i) => (
        <ClassEditor key={cls.id} cls={cls} index={i} />
      ))}
      <button
        type="button"
        className="btn btn-outline-primary btn-sm"
        onClick={() =>
          update((d) => {
            const n = d.customerClasses.length + 1;
            d.customerClasses.push({
              id: `class-${Date.now()}`,
              name: `Customer class ${n}`,
              kind: 'commercial',
              outsideCityLimits: false,
              customerCount: 0,
              avgMonthlyUsage: 10000,
            });
          })
        }
      >
        + Add customer class
      </button>
    </CollapsibleCard>
  );
}

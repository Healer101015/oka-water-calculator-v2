/** Customer class editor: counts + usage per class, multipliers, add/remove. */
import type { CustomerClassKind } from '../../../engine';
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { CheckField, NumberField, SelectField, TextField } from '../common/fields';

const KIND_OPTIONS: Array<{ value: CustomerClassKind; label: string }> = [
  { value: 'residential', label: 'Residential' },
  { value: 'commercial', label: 'Commercial' },
  { value: 'industrial', label: 'Industrial' },
  { value: 'wholesale', label: 'Wholesale' },
  { value: 'institutional', label: 'Institutional' },
  { value: 'other', label: 'Other' },
];

export function ClassesPanel() {
  const classes = useAppStore((s) => s.profile.customerClasses);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <CollapsibleCard title="Customer classes" icon="👥">
      <p className="text-secondary small">
        Most systems start with a single residential class. Add classes for commercial, wholesale, or
        outside-city customers with different counts, usage, or rate multipliers.
      </p>
      {classes.map((cls, i) => (
        <div key={cls.id} className="border rounded p-3 mb-3">
          <div className="d-flex justify-content-between align-items-start">
            <h3 className="h6">{cls.name}</h3>
            {classes.length > 1 && (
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
              />
            </div>
          </div>
          <CheckField
            label="Outside city limits"
            checked={cls.outsideCityLimits}
            onChange={(v) => update((d) => void (d.customerClasses[i].outsideCityLimits = v))}
          />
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
        </div>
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

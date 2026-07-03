/** Tunable Financial Advisor settings (persisted in the profile). */
import { DEFAULT_ADVISOR_SETTINGS } from '../../../engine';
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { NumberField, SelectField } from '../common/fields';

export function AdvisorSettingsPanel() {
  const settings = useAppStore((s) => s.profile.advisorSettings) ?? DEFAULT_ADVISOR_SETTINGS;
  const update = useAppStore((s) => s.updateProfile);

  const set = (mutate: (draft: typeof settings) => void) =>
    update((d) => {
      d.advisorSettings ??= structuredClone(DEFAULT_ADVISOR_SETTINGS);
      mutate(d.advisorSettings);
    });

  const splitTotal =
    settings.revenueSplit.basePct + settings.revenueSplit.addonPct + settings.revenueSplit.volumetricPct;

  return (
    <CollapsibleCard title="Financial Advisor settings" icon="⚙️" defaultOpen={false}>
      <div className="row">
        <div className="col-md-4">
          <NumberField
            label="Affordability threshold"
            suffix="% of MHI"
            min={0.5}
            max={20}
            step={0.1}
            value={settings.epaThresholdPct}
            onChange={(v) => set((s) => void (s.epaThresholdPct = v))}
            help="EPA guidance: 2.5%."
          />
        </div>
        <div className="col-md-4">
          <NumberField
            label="Max annual rate increase"
            suffix="%"
            min={1}
            max={100}
            value={settings.maxAnnualIncreasePct}
            onChange={(v) => set((s) => void (s.maxAnnualIncreasePct = v))}
            help="Rate-shock guard."
          />
        </div>
        <div className="col-md-4">
          <NumberField
            label="Min annual increase in deficit"
            suffix="%"
            min={0}
            max={100}
            value={settings.minAnnualIncreasePctWhileInDeficit}
            onChange={(v) => set((s) => void (s.minAnnualIncreasePctWhileInDeficit = v))}
          />
        </div>
      </div>
      <SelectField
        label="Affordability basis"
        value={settings.affordabilityBasis}
        options={[
          { value: 'water-only', label: 'Water bill only (the old tool behavior)' },
          { value: 'combined', label: 'Combined utilities (subtract other utility bill from the cap)' },
        ]}
        onChange={(v) => set((s) => void (s.affordabilityBasis = v))}
      />
      <h3 className="h6 mt-3">Revenue distribution</h3>
      <div className="row">
        <div className="col-4">
          <NumberField label="Base rate" suffix="%" min={0} max={100} value={settings.revenueSplit.basePct} onChange={(v) => set((s) => void (s.revenueSplit.basePct = v))} />
        </div>
        <div className="col-4">
          <NumberField label="Add-on fee" suffix="%" min={0} max={100} value={settings.revenueSplit.addonPct} onChange={(v) => set((s) => void (s.revenueSplit.addonPct = v))} help="Held static; shown for reference." />
        </div>
        <div className="col-4">
          <NumberField label="Volumetric" suffix="%" min={0} max={100} value={settings.revenueSplit.volumetricPct} onChange={(v) => set((s) => void (s.revenueSplit.volumetricPct = v))} />
        </div>
      </div>
      <div className={`small ${Math.abs(splitTotal - 100) > 0.01 ? 'text-danger' : 'text-secondary'}`}>
        Total: {splitTotal}% {Math.abs(splitTotal - 100) > 0.01 && '(should be 100%)'}
      </div>
      <h3 className="h6 mt-3">Recommended tier shape</h3>
      <div className="row">
        {settings.tierMultipliers.map((m, i) => (
          <div className="col-3" key={i}>
            <NumberField
              label={`Tier ${i + 1} ×`}
              min={0.1}
              step={0.1}
              value={m}
              onChange={(v) => set((s) => void (s.tierMultipliers[i] = v))}
              help={i < settings.tierLimitFactors.length ? undefined : 'Top tier (no limit)'}
            />
          </div>
        ))}
      </div>
      <div className="row">
        {settings.tierLimitFactors.map((f, i) => (
          <div className="col-3" key={i}>
            <NumberField
              label={`Tier ${i + 1} limit (× avg use)`}
              min={0.05}
              step={0.05}
              value={f}
              onChange={(v) => set((s) => void (s.tierLimitFactors[i] = v))}
            />
          </div>
        ))}
      </div>
      <div className="row mt-2">
        <div className="col-md-6">
          <NumberField
            label="Operating ratio target"
            min={0.5}
            step={0.05}
            value={settings.targets.operatingRatio}
            onChange={(v) => set((s) => void (s.targets.operatingRatio = v))}
            help="ORWA guidance: at least 1.25 and steady or climbing."
          />
        </div>
        <div className="col-md-6">
          <NumberField
            label="Debt service coverage (DSCR) target"
            min={0.5}
            step={0.05}
            value={settings.targets.dscr}
            onChange={(v) => set((s) => void (s.targets.dscr = v))}
            help="Lenders typically require 1.2 or better."
          />
        </div>
      </div>
    </CollapsibleCard>
  );
}

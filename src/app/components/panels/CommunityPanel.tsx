/** Community, demographics, and system inputs. */
import { useAppStore } from '../../state/store';
import { CollapsibleCard } from '../common/display';
import { NumberField, SliderField, TextField } from '../common/fields';

export function CommunityPanel() {
  const profile = useAppStore((s) => s.profile);
  const update = useAppStore((s) => s.updateProfile);

  return (
    <CollapsibleCard title="Community information" icon="🏘️">
      <TextField
        label="Community name"
        value={profile.meta.name}
        required
        onChange={(v) => update((d) => void (d.meta.name = v))}
      />
      <NumberField
        label="Median household income"
        prefix="$"
        required
        min={1}
        value={profile.demographics.medianHouseholdIncome}
        onChange={(v) => update((d) => void (d.demographics.medianHouseholdIncome = v))}
        help="Census QuickFacts or ACS table S1901 for your community."
      />
      <NumberField
        label="Poverty level income threshold"
        prefix="$"
        min={1}
        value={profile.demographics.povertyIncomeThreshold}
        onChange={(v) => update((d) => void (d.demographics.povertyIncomeThreshold = v))}
        help="HHS poverty guideline for a typical household size."
      />
      <SliderField
        label="Households below poverty"
        suffix="%"
        min={0}
        max={100}
        value={profile.demographics.pctBelowPoverty}
        onChange={(v) => update((d) => void (d.demographics.pctBelowPoverty = v))}
      />
      <NumberField
        label="Other monthly utility bill (sewer, etc.)"
        prefix="$"
        min={0}
        value={profile.demographics.otherMonthlyUtilityBill ?? 0}
        onChange={(v) =>
          update((d) => void (d.demographics.otherMonthlyUtilityBill = v > 0 ? v : undefined))
        }
        help="Optional. When set, affordability is also shown on a combined-utilities basis (closer to EPA guidance, which covers all utilities — not just water)."
      />
      <SliderField
        label="Water loss (% of production)"
        suffix="%"
        min={0}
        max={50}
        value={profile.system.waterLossPct}
        onChange={(v) => update((d) => void (d.system.waterLossPct = v))}
        help="Share of produced water lost to leaks, breaks, and theft. Systems in good repair are typically 10-15%."
      />
    </CollapsibleCard>
  );
}

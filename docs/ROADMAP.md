# Big-ticket roadmap

Derived from the Oka'/ECU staff meeting notes and call transcript (June–July
2026) and the Known Limitations of the original calculator. The v1 repo
(`oka-water-calculator`) stays frozen as the golden-master reference; all new
capability lands here.

## Already delivered (M0–M6)

| Meeting-notes ask | Status in v2 |
| --- | --- |
| Multiple customer classes (residential/commercial/wholesale, outside-city) | Engine: per-class counts, usage, rate multipliers, full rate overrides |
| Complex rate structures ("19 tiers") | Unlimited tiers, engine + editor UI |
| Accurate tiered revenue (usage distribution, not one average) | Engine integrates over optional per-class histograms |
| Inflation | Compounded O&M/infrastructure inflation |
| Existing reserve balance | `reserves.startingBalance` drives all projections |
| Sustainability metrics (operating ratio, DSCR) | Computed with lender targets |
| EPA affordability beyond water-only | Optional combined-utilities basis |
| Simple for communities, deep for staff | Guided wizard + Advanced mode, one engine |
| Community profiles that feed calculators | JSON profile + published schema + deep links (Power Pages-ready) |

## Phase 1 — Finish the customer-class story in the UI  *(in progress)*

The engine supports usage distributions and per-class rate overrides, but the
UI cannot create them; they are reachable only by hand-editing JSON.

1. **Usage-distribution editor** per class: bins of (monthly usage, % of
   accounts), share-sum indicator, distribution-implied average shown.
   Engine: shares normalize defensively; billed volume, average bills, and
   the representative bill use the distribution-implied average when present.
2. **Per-class rate override editor**: toggle "this class has its own rate
   structure" and edit a full structure (reusing the tier editor). Overrides
   model wholesale/contract customers whose rates do not move with the shared
   What-If structure — disclosed in the UI.

## Phase 2 — Multi-year budget planning  *(in progress)*

Meeting notes: "Inflation and future budget changes are not currently
incorporated"; "what percentage of that budget … is going to change yearly."

- Schema (additive, no version bump): `financial.budgetChanges[]` — named
  recurring O&M changes in year-0 dollars with a start year and optional end
  year (negative = savings). Examples: "second operator, +$62k from year 2",
  "leak-repair contract savings, −$18k years 1–5".
- Engine: `revenueNeedForYear` adds active changes to base O&M before
  inflation; snapshots, projections, and the Advisor all pick it up.
- UI: "Planned budget changes" list in the Financial panel.

## Phase 3 — Seasonality  *(planned)*

Optional per-class monthly usage pattern (12 factors averaging 1). Tier
charges are convex in usage, so summer peaks push bills into higher tiers;
pricing 12 seasonal months is more accurate than 12 × the average month —
the same argument as usage distributions, applied across time. Engine prices
each month of the pattern; annual revenue = Σ monthly. Additive schema field
`customerClasses[].seasonalPattern`.

## Phase 4 — Data-platform integration  *(planned, needs Oka' decisions)*

- `?profileUrl=` load from a hosted Community Profile JSON (Power Pages /
  Dataverse export), building on the published schema.
- CSV/BI export shaped for Power BI ingestion (flat tables per results
  section) to support the staff's Power BI intermediate step.
- Blocked on: where profiles will be hosted, auth model, and which variables
  the case-management system will own (Oka' action item from the meeting).

## Non-goals

- Replacing certified rate studies (grant programs require licensed analysis).
- Wastewater/other-utility modeling beyond the combined-affordability input.

# Oka' Water Rate Planner (v2)

A ground-up rebuild of the Oka' Institute water pricing calculator: a static,
client-side web tool that helps water systems compare rate structures, test
affordability, and plan a financially sustainable future. No server, no
accounts — nothing entered leaves the browser unless the user exports or
shares it.

**Status: development version.** Calculations carry golden-master parity with
the original tool but have not yet been reviewed by a certified rate analyst.

## Two modes, one engine

- **Guided** — a six-step wizard for community water managers: required
  fields only, plain-language results, "why we ask" context on every step.
- **Advanced** — every input beside a tabbed results dashboard, for Oka'
  staff and analysts.

Switching modes never loses data; both drive the same profile and the same
calculation engine.

## What it computes

- Current vs What-If rate comparison: bill breakdowns, revenue vs need,
  bill impact at multiple usage levels.
- Affordability: % of median household income vs the EPA guideline, an
  optional combined-utilities basis, and poverty-level burden.
- Sustainability metrics: operating ratio (target ≥ 1.25), debt service
  coverage ratio (target ≥ 1.2), reserve adequacy, cost recovery %.
- Multi-year projection: inflation, customer growth, planned budget changes
  (named O&M increases/savings with start and optional end years), loans,
  capital projects, grants, reserve roll-forward from a real starting balance.
- **Financial Advisor**: a deterministic, rule-based plan that derives a
  long-term target structure (affordability-capped) and steps rates toward it
  under a rate-shock guard. Not AI; not a certified rate study.

Rate structures support **unlimited tiers** and **multiple customer classes**
(residential/commercial/industrial/wholesale, inside/outside city limits) via
multipliers or full per-class overrides, with optional usage-distribution
histograms for accurate tiered revenue. All of these are editable in the UI —
see `docs/ROADMAP.md` for what's planned next (seasonality, data-platform
integration).

## Architecture

```
src/engine/    Pure TypeScript calculation engine — no React, no DOM.
               Zod schemas define the CommunityProfile domain model and the
               published JSON contract. One unified projection loop powers
               both the What-If view and the Advisor. `withTrace` emits the
               Show Math explanations from the same code that computes.
src/app/       React UI (Vite + React 19 + Zustand + Bootstrap 5 + Chart.js).
public/profiles/  Sample Community Profiles (Ada default + 8 more).
public/schema/    community-profile.v1.schema.json — the integration contract.
fixtures/golden/  Outputs captured from the ORIGINAL tool; the golden-master
                  tests hold the new engine to cent-level parity. Intentional
                  fixes are documented in fixtures/golden/DIVERGENCES.md.
e2e/           Headless browser smoke test (Playwright).
```

## Commands

```
npm run dev          # local dev server
npm test             # engine unit + property + golden-master tests
npm run typecheck    # app + engine (DOM-free) typechecks
npm run build        # static production build in dist/
node e2e/smoke.mjs   # headless smoke test against dist/
npx tsx scripts/generate-profiles.ts   # regenerate presets + JSON schema
npm run capture:golden                 # re-capture fixtures from the old repo
```

Deploy `dist/` to any static host (GitHub Pages, WIX iframe embed). The build
uses relative paths and hash routing, so no server configuration is needed.

## Data & integration

- **JSON profile** (canonical): validated against
  `public/schema/community-profile.v1.schema.json`, versioned with a
  migration chain for future schema changes.
- **Legacy CSV import**: sectioned CSVs exported by the original calculator
  convert automatically (one-way).
- **Deep links**: `#/advanced?profile=<compressed JSON>` carries a full
  profile inside a shareable URL; `#/advanced?profileUrl=<hosted JSON URL>`
  loads a profile from an external system — the hook for a future Power
  Pages / case-management portal ("open in calculator" button).
- **Drafts** autosave to localStorage.

## Relationship to the original tool

The original repo (`oka-water-calculator`) remains the deployed tool and the
golden-master reference. Fixtures were captured by replaying its own scripts
(see `fixtures/capture/harness.mjs`). The new engine reproduces its What-If
numbers exactly in legacy-compat configuration; ten deliberate fixes (e.g.
advisor debt handling, grants double-counted into reserves, the missing
starting-reserve input) are documented in `fixtures/golden/DIVERGENCES.md`.

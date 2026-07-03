# Intentional divergences from the old tool

The golden-master tests (`src/engine/__tests__/golden.test.ts`) assert exact
parity with the old tool's **What-If snapshot** numbers. The items below are
places where the new engine deliberately computes something different. Each
one is a fix, not a regression.

## 1. Advisor debt service: manual debt now ADDS to loan debt

**Old:** the advisor's `calculateTotalRevenueNeedForYear` used
`manualDebt > 0 ? manualDebt : loanPayments` — entering any manual existing
debt silently made the advisor ignore every loan row. The What-If snapshot
engine, meanwhile, added both. The two views could disagree about the same
community (e.g. Ada: $425k manual + a $2.5M loan).

**New:** one `debtServiceForYear` used everywhere; existing debt, loans, and
loan-funded projects always add (with name-based de-dup between loans and
projects preserved).

**Effect:** advisor revenue need is higher for communities with both manual
debt and loans, so recommended rates rise slightly faster. The What-If side
is unchanged (it always added).

## 2. Reserve balance: grants no longer credited twice

**Old:** the advisor added `yearGrants` to the reserve balance *and* had
already subtracted grants from the revenue need (which feeds the revenue gap,
which also feeds reserves). Grant dollars were counted twice.

**New:** `closing = opening + interest(opening) + gap - capitalFromReserves`.
Grants appear once, inside the gap.

## 3. Reserves start from a real balance

**Old:** projections always started reserves at $0; there was no input.
**New:** `financial.reserves.startingBalance` (legacy imports set it to 0 to
reproduce old numbers).

## 4. Reserve interest timing

**Old:** interest multiplied the *end-of-year* balance (after that year's
flows), i.e. deposits earned a full year of interest the year they arrived.
**New:** interest accrues on the positive *opening* balance.

## 5. Advisor transition can introduce tiers

**Old:** a tier the user had disabled could never become enabled during the
transition, so a 2-tier community never grew into the recommended 4-tier
structure (rates for missing tiers were silently ignored in revenue).
**New:** the current structure is re-mapped onto the ideal tier boundaries at
the start of the transition (each new tier starts at the current marginal
rate for its usage band) and then steps toward the ideal.

## 6. `minAnnualIncreasePctWhileInDeficit` is actually enforced

**Old:** declared in settings, never used.
**New:** after a deficit year, every stepped component rises at least this
much (still bounded by the shock cap).

## 7. Amortization: one formula (annual compounding)

The old repo contained three loan-payment functions; script load order meant
the **annual**-compounding one from rate-recommendations.js silently won
everywhere in the deployed tool. The new engine standardizes on that same
annual formula, so this is parity with deployed behavior, not a change —
noted here because it differs from calculations.js's (dead) monthly variant.

## 8. Loan-name de-dup timing

**Old snapshot:** a project was only de-duped against loans *active in the
analysis year*; a project sharing a name with a not-yet-started loan was
double-counted in early years.
**New:** de-dup considers all loan names regardless of year.

## 9. Advisor infrastructure funding follows the profile's method

**Old:** What-If used straight-line, advisor used sinking-fund — two answers
for the same input. **New:** one method per profile
(`financial.infrastructure.fundingMethod`); legacy imports default to
straight-line to reproduce What-If numbers, new profiles default to
sinking-fund.

## 10. Interest-rate drift is linear

**Old:** `interestAdjustment` multiplied into the reserve rate as
`rate + adj/100 * year` applied multiplicatively to an already-compounded
balance — an odd hybrid. **New:** the same linear drift, but applied to the
opening-balance interest calculation only, floored at 0.

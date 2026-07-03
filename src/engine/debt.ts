/**
 * Debt service: the ONE amortization implementation, plus per-year debt
 * aggregation across existing debt, standalone loans, and loan-funded
 * capital projects.
 *
 * Amortization uses annual compounding, matching what the deployed old tool
 * actually computed (its script load order made rate-recommendations.js's
 * annual formula override the monthly variant everywhere).
 */
import type { FinancialInputs, Loan } from './schema/profile';

export const DEFAULT_PROJECT_LOAN_INTEREST_PCT = 3.0;
export const DEFAULT_PROJECT_LOAN_TERM_YEARS = 20;

/** Level annual payment for a loan: P*r(1+r)^n / ((1+r)^n - 1); r=0 -> P/n. */
export function annualLoanPayment(principal: number, interestPct: number, termYears: number): number {
  if (principal <= 0 || termYears <= 0) return 0;
  const r = interestPct / 100;
  if (r <= 0) return principal / termYears;
  const growth = Math.pow(1 + r, termYears);
  if (growth - 1 === 0) return principal / termYears;
  return (principal * r * growth) / (growth - 1);
}

export interface DebtServiceYear {
  existing: number;
  loans: number;
  projectLoans: number;
  total: number;
}

/** A loan is in repayment for years [startYear, startYear + termYears). */
function loanActive(startYear: number, termYears: number, year: number): boolean {
  return startYear <= year && year < startYear + termYears;
}

/**
 * Debt service owed in a given projection year.
 *
 * All three sources ADD together (the old snapshot engine's behavior; the old
 * advisor engine incorrectly let manual existing debt replace loan payments —
 * see fixtures/golden/DIVERGENCES.md).
 *
 * A loan-funded project is skipped when a standalone loan shares its
 * (case-insensitive) name, so users who enter both the project and its loan
 * are not double-counted.
 */
export function debtServiceForYear(financial: FinancialInputs, year: number): DebtServiceYear {
  const result: DebtServiceYear = { existing: 0, loans: 0, projectLoans: 0, total: 0 };

  if (financial.existingDebt.annualPayment > 0 && year < financial.existingDebt.remainingYears) {
    result.existing = financial.existingDebt.annualPayment;
  }

  const loanNames = new Set<string>();
  for (const loan of financial.loans) {
    loanNames.add(loan.name.trim().toLowerCase());
    if (loanActive(loan.startYear, loan.termYears, year)) {
      result.loans += annualLoanPayment(loan.amount, loan.interestPct, loan.termYears);
    }
  }

  for (const project of financial.projects) {
    if (project.funding !== 'loan') continue;
    if (loanNames.has(project.name.trim().toLowerCase())) continue;
    const term = project.loanTermYears ?? DEFAULT_PROJECT_LOAN_TERM_YEARS;
    const interest = project.loanInterestPct ?? DEFAULT_PROJECT_LOAN_INTEREST_PCT;
    if (loanActive(project.year, term, year)) {
      result.projectLoans += annualLoanPayment(project.cost, interest, term);
    }
  }

  result.total = result.existing + result.loans + result.projectLoans;
  return result;
}

/** Loans (standalone + implied project loans) that originate in a given year. */
export function newLoansInYear(financial: FinancialInputs, year: number): Loan[] {
  const out: Loan[] = [];
  const loanNames = new Set(financial.loans.map((l) => l.name.trim().toLowerCase()));
  for (const loan of financial.loans) {
    if (loan.startYear === year) out.push(loan);
  }
  for (const project of financial.projects) {
    if (project.funding !== 'loan' || project.year !== year) continue;
    if (loanNames.has(project.name.trim().toLowerCase())) continue;
    out.push({
      id: `project-loan:${project.id}`,
      name: project.name,
      amount: project.cost,
      interestPct: project.loanInterestPct ?? DEFAULT_PROJECT_LOAN_INTEREST_PCT,
      termYears: project.loanTermYears ?? DEFAULT_PROJECT_LOAN_TERM_YEARS,
      startYear: project.year,
    });
  }
  return out;
}

import type { LoanInput, PrePayment, RateChange } from '../types/loan';

export const validateLoan = (loan: LoanInput): string | null => {
  if (loan.principal <= 0) return 'Principal must be positive';
  if (loan.annualRate <= 0 || loan.annualRate > 50)
    return 'Interest rate must be between 0 and 50%';
  if (loan.emi <= 0) return 'EMI must be positive';
  if (loan.emiDebitDay < 1 || loan.emiDebitDay > 28)
    return 'EMI debit day must be between 1 and 28';
  if (!loan.startDate || Number.isNaN(new Date(loan.startDate).getTime()))
    return 'Please enter a valid loan start date';

  if (loan.emiStepUp) {
    const { pct, from } = loan.emiStepUp;
    if (!(pct > 0 && pct <= 50)) return 'Yearly EMI increase must be between 0 and 50%';
    if (!from || Number.isNaN(new Date(from).getTime()))
      return 'Yearly EMI increase needs a valid start date';
  }

  const firstMonthInterest = loan.principal * (loan.annualRate / 100 / 12);
  if (loan.emi <= firstMonthInterest) {
    return `EMI (${loan.emi}) must exceed first month's interest (${Math.round(firstMonthInterest)}) to repay the loan`;
  }

  return null;
};

// ─── Request parsing (API trust boundary) ─────────────────────────────

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEMS = 500;

const isIsoDate = (v: unknown): v is string =>
  typeof v === 'string' && ISO_DATE.test(v) && !Number.isNaN(new Date(v).getTime());

const finite = (v: unknown): number | null =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

export interface LoanPayload {
  loan: LoanInput;
  prePayments: PrePayment[];
  rateChanges: RateChange[];
}

/**
 * Rebuilds loan data from an untrusted request body, keeping only known fields
 * with the right types (numbers finite, dates strict YYYY-MM-DD). Returns an
 * error message instead when anything is malformed. Output is safe to render.
 */
export const parseLoanPayload = (
  body: unknown,
): { data: LoanPayload; error: null } | { data: null; error: string } => {
  const fail = (error: string) => ({ data: null, error }) as const;
  if (!body || typeof body !== 'object') return fail('Invalid request body');
  const b = body as Record<string, unknown>;
  const l = b.loan as Record<string, unknown> | undefined;
  if (!l || typeof l !== 'object') return fail('Loan data is required');

  const principal = finite(l.principal);
  const annualRate = finite(l.annualRate);
  const emi = finite(l.emi);
  const emiDebitDay = finite(l.emiDebitDay);
  if (principal === null || annualRate === null || emi === null || emiDebitDay === null)
    return fail('Loan amounts must be numbers');
  if (!isIsoDate(l.startDate)) return fail('Please enter a valid loan start date');

  let emiStepUp: LoanInput['emiStepUp'];
  if (l.emiStepUp !== undefined && l.emiStepUp !== null) {
    const s = l.emiStepUp as Record<string, unknown>;
    const pct = finite(s.pct);
    if (pct === null || !isIsoDate(s.from)) return fail('Invalid yearly EMI increase');
    emiStepUp = { pct, from: s.from };
  }

  const loan: LoanInput = {
    id: typeof l.id === 'string' ? l.id.slice(0, 64) : 'loan',
    principal,
    annualRate,
    emi,
    emiDebitDay,
    startDate: l.startDate,
    ...(emiStepUp && { emiStepUp }),
  };
  const loanError = validateLoan(loan);
  if (loanError) return fail(loanError);

  const rawPPs = b.prePayments ?? [];
  const rawRCs = b.rateChanges ?? [];
  if (!Array.isArray(rawPPs) || !Array.isArray(rawRCs)) return fail('Invalid request body');
  if (rawPPs.length > MAX_ITEMS || rawRCs.length > MAX_ITEMS) return fail('Too many entries');

  const prePayments: PrePayment[] = [];
  for (const raw of rawPPs) {
    const p = parsePrePayment(raw);
    if (!p) return fail('Invalid pre-payment');
    prePayments.push(p);
  }

  const rateChanges: RateChange[] = [];
  for (const raw of rawRCs) {
    const r = (raw ?? {}) as Record<string, unknown>;
    const newRate = finite(r.newRate);
    if (newRate === null || newRate < 0 || newRate > 50 || !isIsoDate(r.date))
      return fail('Invalid rate change');
    rateChanges.push({
      id: typeof r.id === 'string' ? r.id.slice(0, 64) : 'rc',
      date: r.date,
      newRate,
    });
  }

  return { data: { loan, prePayments, rateChanges }, error: null };
};

export const parsePrePayment = (raw: unknown): PrePayment | null => {
  const p = (raw ?? {}) as Record<string, unknown>;
  const amount = finite(p.amount);
  if (amount === null || amount <= 0 || !isIsoDate(p.date)) return null;
  const pp: PrePayment = {
    id: typeof p.id === 'string' ? p.id.slice(0, 64) : 'pp',
    date: p.date,
    amount,
  };
  if (p.mode === 'emi') pp.mode = 'emi';
  if (p.repeat !== undefined && p.repeat !== null) {
    const r = p.repeat as Record<string, unknown>;
    if (r.every !== 'month' && r.every !== 'year') return null;
    if (r.until !== undefined && !isIsoDate(r.until)) return null;
    pp.repeat = { every: r.every, ...(r.until !== undefined && { until: r.until as string }) };
  }
  return pp;
};

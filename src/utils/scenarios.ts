import type { LoanInput, PrePayment, RateChange, AmortizationResult } from '../types/loan';
import { calculateAmortization } from './amortization';

const monthKey = (isoDate: string) => isoDate.substring(0, 7);

/** Index of the first schedule row on or after the month of `isoDate`, or -1 if the loan has ended by then. */
const rowIndexFrom = (result: AmortizationResult, isoDate: string): number =>
  result.schedule.findIndex((row) => monthKey(row.date) >= monthKey(isoDate));

const monthlyFromAnnual = (annualPct: number) => Math.pow(1 + annualPct / 100, 1 / 12) - 1;

// ─── Pre-pay or invest ────────────────────────────────────────────────

export interface PrepayVsInvestResult {
  interestSaved: number;
  monthsSaved: number;
  /** Date both options are valued at: when the loan would close without this pre-payment. */
  horizonDate: string;
  /** Value at horizon if the amount is invested instead. */
  investValue: number;
  /** Value at horizon if pre-paid, with every EMI freed up afterwards invested at the same return. */
  prepayValue: number;
  /** Yearly return above which investing beats pre-paying; null if above 100%. */
  breakEvenReturnPct: number | null;
}

/**
 * Compares putting `amount` into the loan on `date` against investing it at
 * `annualReturnPct` (after tax). Both sides are valued on the date the loan
 * would otherwise close, so the pre-pay side gets credit for EMIs it frees up.
 */
export const comparePrepayVsInvest = (
  loan: LoanInput,
  prePayments: PrePayment[],
  rateChanges: RateChange[],
  amount: number,
  date: string,
  annualReturnPct: number,
): PrepayVsInvestResult | null => {
  if (!(amount > 0)) return null;
  const current = calculateAmortization(loan, prePayments, rateChanges);
  const start = rowIndexFrom(current, date);
  if (start === -1) return null;

  const prepaid = calculateAmortization(
    loan,
    [...prePayments, { id: 'compare-prepay', date: current.schedule[start].date, amount }],
    rateChanges,
  );

  // Cash freed each month by pre-paying (the pre-payment itself is the cost, not a saving).
  const end = current.schedule.length - 1;
  const freed: number[] = [];
  for (let i = start; i <= end; i++) {
    const paidWithPrepay = (prepaid.schedule[i]?.totalPayment ?? 0) - (i === start ? amount : 0);
    freed.push(current.schedule[i].totalPayment - paidWithPrepay);
  }

  const valueAt = (annualPct: number) => {
    const r = monthlyFromAnnual(annualPct);
    const invest = amount * Math.pow(1 + r, end - start);
    const prepay = freed.reduce((sum, cash, j) => sum + cash * Math.pow(1 + r, end - start - j), 0);
    return { invest, prepay };
  };

  // Investing gains on returns; pre-paying wins at 0%. Find where they cross.
  let breakEvenReturnPct: number | null = null;
  const gap = (pct: number) => {
    const v = valueAt(pct);
    return v.invest - v.prepay;
  };
  if (gap(100) >= 0) {
    let lo = 0;
    let hi = 100;
    for (let i = 0; i < 50; i++) {
      const mid = (lo + hi) / 2;
      if (gap(mid) >= 0) hi = mid;
      else lo = mid;
    }
    breakEvenReturnPct = Math.round(hi * 10) / 10;
  }

  const { invest, prepay } = valueAt(annualReturnPct);
  return {
    interestSaved: Math.round(current.totalInterest - prepaid.totalInterest),
    monthsSaved: current.totalMonths - prepaid.totalMonths,
    horizonDate: current.closureDate,
    investValue: Math.round(invest),
    prepayValue: Math.round(prepay),
    breakEvenReturnPct,
  };
};

// ─── Balance transfer ─────────────────────────────────────────────────

export interface BalanceTransferResult {
  outstandingAtTransfer: number;
  currentRateAtTransfer: number;
  fees: number;
  interestSaved: number;
  monthsSaved: number;
  netSaving: number;
  /** First EMI date by which interest saved has covered the fees; null if never. */
  breakEvenDate: string | null;
  newClosureDate: string;
}

/**
 * Moves the loan to `newRate` from `transferDate`, keeping the same EMI (so it
 * closes sooner). Rate changes after the transfer are dropped, since the new
 * bank's rate replaces them. Fees = `feePct`% of the outstanding + `otherCharges`.
 */
export const evaluateBalanceTransfer = (
  loan: LoanInput,
  prePayments: PrePayment[],
  rateChanges: RateChange[],
  newRate: number,
  transferDate: string,
  feePct: number,
  otherCharges: number,
): BalanceTransferResult | null => {
  if (!(newRate > 0 && newRate <= 50)) return null;
  const current = calculateAmortization(loan, prePayments, rateChanges);
  const start = rowIndexFrom(current, transferDate);
  if (start === -1) return null;

  const row = current.schedule[start];
  const transferRates: RateChange[] = [
    ...rateChanges.filter((rc) => monthKey(rc.date) < monthKey(row.date)),
    { id: 'balance-transfer', date: row.date, newRate },
  ];
  const transferred = calculateAmortization(loan, prePayments, transferRates);

  const fees = Math.round(
    (row.openingBalance * Math.max(0, feePct)) / 100 + Math.max(0, otherCharges),
  );

  let breakEvenDate: string | null = null;
  let saved = 0;
  for (let i = start; i < current.schedule.length; i++) {
    saved +=
      current.schedule[i].interestComponent - (transferred.schedule[i]?.interestComponent ?? 0);
    if (saved >= fees) {
      breakEvenDate = current.schedule[i].date;
      break;
    }
  }

  const interestSaved = Math.round(current.totalInterest - transferred.totalInterest);
  return {
    outstandingAtTransfer: Math.round(row.openingBalance),
    currentRateAtTransfer: row.annualRate,
    fees,
    interestSaved,
    monthsSaved: current.totalMonths - transferred.totalMonths,
    netSaving: interestSaved - fees,
    breakEvenDate,
    newClosureDate: transferred.closureDate,
  };
};

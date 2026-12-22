export interface LoanInput {
  id: string;
  principal: number;
  annualRate: number;
  emi: number;
  emiDebitDay: number; // 1-28
  startDate: string; // ISO date string (YYYY-MM-DD)
  /** Optional plan to raise the EMI by `pct`% every 12 months, starting the month of `from`. */
  emiStepUp?: EmiStepUp;
}

export interface EmiStepUp {
  pct: number; // yearly increase, e.g. 5 for 5%
  from: string; // ISO date; first increase applies in this month
}

/**
 * What the bank does with a pre-payment:
 * - 'tenure': EMI stays the same, loan ends sooner (default)
 * - 'emi': loan end date stays the same, EMI goes down
 */
export type PrePaymentMode = 'tenure' | 'emi';

export interface PrePaymentRepeat {
  every: 'month' | 'year';
  until?: string; // ISO date, inclusive; omitted = until the loan is closed
}

export interface PrePayment {
  id: string;
  date: string; // ISO date string
  amount: number;
  mode?: PrePaymentMode; // default 'tenure'
  repeat?: PrePaymentRepeat; // omitted = one-time
}

export interface RateChange {
  id: string;
  date: string; // ISO date string - effective from this month
  newRate: number; // new annual rate %
}

export interface AmortizationRow {
  month: number;
  date: string;
  openingBalance: number;
  interestComponent: number;
  principalComponent: number;
  prePayment: number;
  totalPayment: number;
  closingBalance: number;
  annualRate: number; // effective rate for this month
  emi: number; // scheduled EMI for this month (changes with step-ups and EMI-reducing pre-payments)
}

export interface AmortizationResult {
  schedule: AmortizationRow[];
  totalInterest: number;
  totalAmountPaid: number;
  closureDate: string;
  totalMonths: number;
}

export interface LoanSummary {
  withPrePayments: AmortizationResult;
  withoutPrePayments: AmortizationResult;
  interestSaved: number;
  monthsSaved: number;
}

import { addMonths, format, parseISO, lastDayOfMonth } from 'date-fns';
import type {
  LoanInput,
  PrePayment,
  RateChange,
  AmortizationRow,
  AmortizationResult,
} from '../types/loan';

// Re-export for backward compatibility — consumers can import from here or directly
export { validateLoan } from './validation';
export { generateSummary } from './summary';

const MAX_MONTHS = 600;

const getEmiDate = (year: number, month: number, emiDay: number): Date => {
  const lastDay = lastDayOfMonth(new Date(year, month, 1)).getDate();
  return new Date(year, month, Math.min(emiDay, lastDay));
};

interface MonthPrePayment {
  amount: number;
  reduceEmi: boolean; // true if any pre-payment this month asks to keep tenure and lower the EMI
}

const isValidDate = (iso: string | undefined): iso is string =>
  typeof iso === 'string' && !Number.isNaN(parseISO(iso).getTime());

/**
 * Expands repeating pre-payments into one entry per month and groups by month.
 * Repeats stop at `until` or at `horizon` (the engine's max loan length), whichever is first.
 */
const groupPrePaymentsByMonth = (
  prePayments: PrePayment[],
  horizon: Date,
): Map<string, MonthPrePayment> => {
  const map = new Map<string, MonthPrePayment>();
  const add = (date: Date, pp: PrePayment) => {
    const key = format(date, 'yyyy-MM');
    const entry = map.get(key) ?? { amount: 0, reduceEmi: false };
    entry.amount += pp.amount;
    entry.reduceEmi ||= pp.mode === 'emi';
    map.set(key, entry);
  };

  for (const pp of prePayments) {
    if (!Number.isFinite(pp.amount) || pp.amount <= 0 || !isValidDate(pp.date)) continue;
    const first = parseISO(pp.date);
    const step = pp.repeat?.every === 'month' ? 1 : pp.repeat?.every === 'year' ? 12 : 0;
    if (step === 0) {
      add(first, pp);
      continue;
    }
    const until = isValidDate(pp.repeat?.until) ? parseISO(pp.repeat!.until!) : horizon;
    const last = until < horizon ? until : horizon;
    for (let i = 0; i < MAX_MONTHS; i++) {
      const date = addMonths(first, i * step);
      if (date > last) break;
      add(date, pp);
    }
  }
  return map;
};

const monthIndex = (date: Date): number => date.getFullYear() * 12 + date.getMonth();

/** Months needed to clear `outstanding` paying `emi` at `monthlyRate`, or null if the EMI never clears it. */
const remainingMonths = (outstanding: number, monthlyRate: number, emi: number): number | null => {
  if (monthlyRate === 0) return Math.ceil(outstanding / emi);
  if (emi <= outstanding * monthlyRate) return null;
  return Math.ceil(-Math.log(1 - (monthlyRate * outstanding) / emi) / Math.log(1 + monthlyRate));
};

/**
 * Standard reducing-balance EMI for `principal` over `months` at `annualRate`%.
 * Rounded up to the next rupee, as banks do, so the loan never runs past `months`.
 */
export const calculateEmi = (principal: number, annualRate: number, months: number): number => {
  if (principal <= 0 || months <= 0) return 0;
  const r = annualRate / 100 / 12;
  if (r === 0) return Math.ceil(principal / months);
  const growth = Math.pow(1 + r, months);
  return Math.ceil((principal * r * growth) / (growth - 1));
};

const buildRateByMonth = (rateChanges: RateChange[]): Map<string, number> => {
  const sorted = [...rateChanges].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  );
  const map = new Map<string, number>();
  for (const rc of sorted) {
    const key = format(parseISO(rc.date), 'yyyy-MM');
    map.set(key, rc.newRate);
  }
  return map;
};

const roundTwo = (n: number): number => Math.round(n * 100) / 100;

export const calculateAmortization = (
  loan: LoanInput,
  prePayments: PrePayment[],
  rateChanges: RateChange[] = [],
): AmortizationResult => {
  let currentAnnualRate = loan.annualRate;
  let monthlyRate = currentAnnualRate / 100 / 12;
  let currentEmi = loan.emi;

  const startDate = parseISO(loan.startDate);
  const ppByMonth = groupPrePaymentsByMonth(prePayments, addMonths(startDate, MAX_MONTHS));
  const rateByMonth = buildRateByMonth(rateChanges);

  const stepUp =
    loan.emiStepUp &&
    loan.emiStepUp.pct > 0 &&
    loan.emiStepUp.pct <= 50 &&
    isValidDate(loan.emiStepUp.from)
      ? {
          factor: 1 + loan.emiStepUp.pct / 100,
          fromIndex: monthIndex(parseISO(loan.emiStepUp.from)),
        }
      : null;

  let outstanding = loan.principal;
  const schedule: AmortizationRow[] = [];
  let totalInterest = 0;
  let totalPaid = 0;
  let monthNum = 0;

  let currentDate = getEmiDate(startDate.getFullYear(), startDate.getMonth(), loan.emiDebitDay);

  // If start date is after the EMI day in that month, move to next month
  if (currentDate < startDate) {
    currentDate = addMonths(currentDate, 1);
    currentDate = getEmiDate(currentDate.getFullYear(), currentDate.getMonth(), loan.emiDebitDay);
  }

  while (outstanding > 0.01 && monthNum < MAX_MONTHS) {
    monthNum++;
    const dateStr = format(currentDate, 'yyyy-MM-dd');
    const monthKey = format(currentDate, 'yyyy-MM');
    const openingBalance = outstanding;

    // Apply rate change if scheduled this month
    const newRate = rateByMonth.get(monthKey);
    if (newRate !== undefined) {
      currentAnnualRate = newRate;
      monthlyRate = currentAnnualRate / 100 / 12;
    }

    // Yearly EMI step-up: first raise in the `from` month, then every 12 months
    if (stepUp) {
      const sinceStart = monthIndex(currentDate) - stepUp.fromIndex;
      if (sinceStart >= 0 && sinceStart % 12 === 0) {
        currentEmi = Math.round(currentEmi * stepUp.factor);
      }
    }

    // Apply pre-payment BEFORE interest calculation
    // In Indian home loans, pre-payment reduces the principal immediately,
    // so interest from that point is calculated on the reduced balance.
    let ppAmount = 0;
    const scheduledPP = ppByMonth.get(monthKey);
    if (scheduledPP && outstanding > 0.01) {
      // For "lower EMI" pre-payments, keep the remaining tenure fixed: measure it before paying.
      const tenureLeft = scheduledPP.reduceEmi
        ? remainingMonths(outstanding, monthlyRate, currentEmi)
        : null;
      ppAmount = Math.min(scheduledPP.amount, outstanding);
      outstanding -= ppAmount;
      totalPaid += ppAmount;
      if (tenureLeft !== null && outstanding > 0.01) {
        currentEmi = calculateEmi(outstanding, currentAnnualRate, tenureLeft);
      }
    }

    const interest = outstanding * monthlyRate;
    let principalPortion: number;
    let emiPaid: number;

    if (outstanding <= 0.01) {
      emiPaid = 0;
      principalPortion = 0;
    } else if (outstanding + interest <= currentEmi) {
      emiPaid = outstanding + interest;
      principalPortion = outstanding;
    } else {
      emiPaid = currentEmi;
      principalPortion = currentEmi - interest;
    }

    outstanding -= principalPortion;
    totalInterest += interest;
    totalPaid += emiPaid;

    if (outstanding < 0.01) outstanding = 0;

    schedule.push({
      month: monthNum,
      date: dateStr,
      openingBalance: roundTwo(openingBalance),
      interestComponent: roundTwo(interest),
      principalComponent: roundTwo(principalPortion),
      prePayment: roundTwo(ppAmount),
      totalPayment: roundTwo(emiPaid + ppAmount),
      closingBalance: roundTwo(outstanding),
      annualRate: currentAnnualRate,
      emi: roundTwo(currentEmi),
    });

    if (outstanding <= 0) break;

    currentDate = addMonths(currentDate, 1);
    currentDate = getEmiDate(currentDate.getFullYear(), currentDate.getMonth(), loan.emiDebitDay);
  }

  const lastRow = schedule[schedule.length - 1];
  return {
    schedule,
    totalInterest: roundTwo(totalInterest),
    totalAmountPaid: roundTwo(totalPaid),
    closureDate: lastRow?.date || loan.startDate,
    totalMonths: schedule.length,
  };
};

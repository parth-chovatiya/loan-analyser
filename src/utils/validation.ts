import type { LoanInput } from '../types/loan';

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

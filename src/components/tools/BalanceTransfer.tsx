import { useMemo, useState } from 'react';
import { ArrowRightLeft } from 'lucide-react';
import type { LoanInput, PrePayment, RateChange } from '../../types/loan';
import { evaluateBalanceTransfer } from '../../utils/scenarios';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ToolCard, toolInputClass, toolLabelClass, monthStartIso } from './ToolCard';

interface Props {
  loan: LoanInput;
  prePayments: PrePayment[];
  rateChanges: RateChange[];
}

export const BalanceTransfer = ({ loan, prePayments, rateChanges }: Props) => {
  const [newRate, setNewRate] = useState(String(Math.max(0.1, loan.annualRate - 0.5)));
  const [feePct, setFeePct] = useState('0.5');
  const [otherCharges, setOtherCharges] = useState('0');
  const [date, setDate] = useState(monthStartIso(1));

  const result = useMemo(
    () =>
      evaluateBalanceTransfer(
        loan,
        prePayments,
        rateChanges,
        Number(newRate),
        date,
        Number(feePct),
        Number(otherCharges),
      ),
    [loan, prePayments, rateChanges, newRate, date, feePct, otherCharges],
  );

  const worthIt = result ? result.netSaving > 0 : false;

  return (
    <ToolCard
      icon={<ArrowRightLeft className="h-5 w-5" strokeWidth={2} />}
      iconClass="bg-gradient-to-br from-sky-500 to-blue-600"
      title="Switch to another bank?"
      subtitle="Check if a lower rate from another bank is worth the fees (balance transfer)."
    >
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className={toolLabelClass} htmlFor="bt-rate">
            New rate
          </label>
          <div className="relative">
            <input
              id="bt-rate"
              type="number"
              className={`${toolInputClass} pr-8`}
              value={newRate}
              onChange={(e) => setNewRate(e.target.value)}
              min="0.1"
              max="50"
              step="0.05"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              %
            </span>
          </div>
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="bt-fee">
            Processing fee
          </label>
          <div className="relative">
            <input
              id="bt-fee"
              type="number"
              className={`${toolInputClass} pr-8`}
              value={feePct}
              onChange={(e) => setFeePct(e.target.value)}
              min="0"
              max="10"
              step="0.05"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              %
            </span>
          </div>
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="bt-other">
            Other charges
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              &#8377;
            </span>
            <input
              id="bt-other"
              type="number"
              className={`${toolInputClass} pl-8`}
              value={otherCharges}
              onChange={(e) => setOtherCharges(e.target.value)}
              min="0"
            />
          </div>
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="bt-date">
            Switch in
          </label>
          <input
            id="bt-date"
            type="date"
            className={toolInputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
      </div>
      <p className="mt-1.5 text-xs text-slate-400">
        Other charges: legal, valuation, stamp duty, MOD, any foreclosure charge from your current
        bank.
      </p>

      {result ? (
        <div className="mt-5 space-y-4">
          <p
            className={`rounded-xl px-4 py-3 text-sm ${worthIt ? 'bg-emerald-50 text-emerald-900' : 'bg-rose-50 text-rose-900'}`}
          >
            {worthIt ? (
              <>
                <strong>Worth it.</strong> You save{' '}
                <strong>{formatCurrency(result.netSaving)}</strong> after fees
                {result.breakEvenDate && (
                  <>, and fees are covered by {formatDate(result.breakEvenDate)}</>
                )}
                .
              </>
            ) : (
              <>
                <strong>Not worth it.</strong> Fees and interest cost you{' '}
                {formatCurrency(Math.abs(result.netSaving))} more than staying.
              </>
            )}
          </p>
          <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              ['Loan left at switch', formatCurrency(result.outstandingAtTransfer)],
              ['Fees', formatCurrency(result.fees)],
              ['Interest saved', formatCurrency(result.interestSaved)],
              [
                'Loan ends',
                `${formatDate(result.newClosureDate)}${result.monthsSaved > 0 ? ` (${result.monthsSaved} mo sooner)` : ''}`,
              ],
            ].map(([label, value]) => (
              <div
                key={label}
                className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2.5"
              >
                <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {label}
                </dt>
                <dd className="mt-0.5 text-sm font-bold tabular-nums text-slate-900">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-slate-400">
            Your rate at the switch: {result.currentRateAtTransfer}%. Assumes the same EMI at the
            new bank, so the loan ends sooner. Rate changes you added after the switch date are
            ignored.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-400">
          Enter a rate and a switch date before the loan ends.
        </p>
      )}
    </ToolCard>
  );
};

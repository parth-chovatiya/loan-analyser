import { useMemo, useState } from 'react';
import { Scale } from 'lucide-react';
import type { LoanInput, PrePayment, RateChange } from '../../types/loan';
import { comparePrepayVsInvest } from '../../utils/scenarios';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ToolCard, toolInputClass, toolLabelClass, monthStartIso } from './ToolCard';

interface Props {
  loan: LoanInput;
  prePayments: PrePayment[];
  rateChanges: RateChange[];
}

const RETURN_PRESETS = [6, 8, 10, 12];

export const PrepayVsInvest = ({ loan, prePayments, rateChanges }: Props) => {
  const [amount, setAmount] = useState('100000');
  const [date, setDate] = useState(monthStartIso(0));
  const [returnPct, setReturnPct] = useState('8');

  const result = useMemo(
    () =>
      comparePrepayVsInvest(
        loan,
        prePayments,
        rateChanges,
        Number(amount),
        date,
        Math.max(0, Number(returnPct)),
      ),
    [loan, prePayments, rateChanges, amount, date, returnPct],
  );

  const prepayWins = result ? result.prepayValue >= result.investValue : false;
  const max = result ? Math.max(result.prepayValue, result.investValue, 1) : 1;

  return (
    <ToolCard
      icon={<Scale className="h-5 w-5" strokeWidth={2} />}
      iconClass="bg-gradient-to-br from-violet-500 to-purple-600"
      title="Pre-pay or invest?"
      subtitle="Should extra money go into the loan, or into an FD or mutual fund?"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={toolLabelClass} htmlFor="pvi-amount">
            Amount
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              &#8377;
            </span>
            <input
              id="pvi-amount"
              type="number"
              className={`${toolInputClass} pl-8`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              min="1"
            />
          </div>
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="pvi-date">
            When
          </label>
          <input
            id="pvi-date"
            type="date"
            className={toolInputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="pvi-return">
            Investment return (after tax)
          </label>
          <div className="relative">
            <input
              id="pvi-return"
              type="number"
              className={`${toolInputClass} pr-14`}
              value={returnPct}
              onChange={(e) => setReturnPct(e.target.value)}
              min="0"
              max="50"
              step="0.5"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              % / yr
            </span>
          </div>
          <div className="mt-1.5 flex gap-1.5">
            {RETURN_PRESETS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReturnPct(String(p))}
                className={`cursor-pointer rounded-lg px-2.5 py-1 text-xs font-medium transition-colors ${
                  Number(returnPct) === p
                    ? 'bg-violet-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {p}%
              </button>
            ))}
          </div>
        </div>
      </div>

      {result ? (
        <div className="mt-5 space-y-4">
          <p
            className={`rounded-xl px-4 py-3 text-sm ${prepayWins ? 'bg-blue-50 text-blue-900' : 'bg-violet-50 text-violet-900'}`}
          >
            <strong>{prepayWins ? 'Pre-paying' : 'Investing'} comes out ahead</strong> by{' '}
            {formatCurrency(Math.abs(result.prepayValue - result.investValue))} by{' '}
            {formatDate(result.horizonDate)}.{' '}
            {result.breakEvenReturnPct !== null && (
              <>
                Investing wins only if it earns more than{' '}
                <strong>{result.breakEvenReturnPct}% a year after tax</strong>.
              </>
            )}
          </p>

          <div className="space-y-3">
            {[
              {
                label: 'Pre-pay the loan',
                value: result.prepayValue,
                bar: 'bg-blue-600',
                note: `Saves ${formatCurrency(result.interestSaved)} interest, ends ${result.monthsSaved} months sooner. EMIs you no longer pay get invested.`,
              },
              {
                label: 'Invest instead',
                value: result.investValue,
                bar: 'bg-violet-600',
                note: `${formatCurrency(Number(amount))} growing at ${Number(returnPct)}% a year.`,
              },
            ].map((row) => (
              <div key={row.label}>
                <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                  <span className="font-medium text-slate-700">{row.label}</span>
                  <span className="font-bold tabular-nums text-slate-900">
                    {formatCurrency(row.value)}
                  </span>
                </div>
                <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${row.bar}`}
                    style={{ width: `${(row.value / max) * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-500">{row.note}</p>
              </div>
            ))}
          </div>

          <p className="text-xs text-slate-400">
            Both are valued on {formatDate(result.horizonDate)}, when the loan would otherwise end.
            Pre-paying is a guaranteed saving; investment returns can go up or down. Tax benefits on
            home loan interest lower your real loan cost and make investing look better.
          </p>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-400">
          Enter an amount and a date before the loan ends.
        </p>
      )}
    </ToolCard>
  );
};

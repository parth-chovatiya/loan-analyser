import { useMemo, useState } from 'react';
import { TrendingUp } from 'lucide-react';
import type { LoanInput, PrePayment, RateChange } from '../../types/loan';
import { calculateAmortization } from '../../utils/amortization';
import { formatCurrency, formatDate } from '../../utils/formatters';
import { ToolCard, toolInputClass, toolLabelClass, monthStartIso } from './ToolCard';

interface Props {
  loan: LoanInput;
  prePayments: PrePayment[];
  rateChanges: RateChange[];
  onChange: (loan: LoanInput) => void;
}

export const EmiStepUpCard = ({ loan, prePayments, rateChanges, onChange }: Props) => {
  const active = loan.emiStepUp;
  const [pct, setPct] = useState(String(active?.pct ?? 5));
  const [from, setFrom] = useState(active?.from ?? monthStartIso(1));

  const preview = useMemo(() => {
    const p = Number(pct);
    if (!(p > 0 && p <= 50) || !from) return null;
    const without = calculateAmortization(
      { ...loan, emiStepUp: undefined },
      prePayments,
      rateChanges,
    );
    const withStep = calculateAmortization(
      { ...loan, emiStepUp: { pct: p, from } },
      prePayments,
      rateChanges,
    );
    const firstRaise = withStep.schedule.find(
      (r) => r.date.substring(0, 7) >= from.substring(0, 7),
    );
    return {
      interestSaved: Math.round(without.totalInterest - withStep.totalInterest),
      monthsSaved: without.totalMonths - withStep.totalMonths,
      closure: withStep.closureDate,
      firstEmi: firstRaise?.emi ?? null,
    };
  }, [loan, prePayments, rateChanges, pct, from]);

  const isApplied = active && active.pct === Number(pct) && active.from === from;

  return (
    <ToolCard
      icon={<TrendingUp className="h-5 w-5" strokeWidth={2} />}
      iconClass="bg-gradient-to-br from-emerald-500 to-teal-600"
      title="Raise EMI every year"
      subtitle="As your salary grows, a small yearly EMI increase closes the loan years earlier."
    >
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className={toolLabelClass} htmlFor="stepup-pct">
            Increase by
          </label>
          <div className="relative">
            <input
              id="stepup-pct"
              type="number"
              className={`${toolInputClass} pr-8`}
              value={pct}
              onChange={(e) => setPct(e.target.value)}
              min="1"
              max="50"
              step="0.5"
            />
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              %
            </span>
          </div>
        </div>
        <div>
          <label className={toolLabelClass} htmlFor="stepup-from">
            Starting
          </label>
          <input
            id="stepup-from"
            type="date"
            className={toolInputClass}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
        </div>
      </div>

      {preview && (
        <p className="mt-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          {preview.firstEmi !== null && (
            <>
              EMI becomes <strong>{formatCurrency(preview.firstEmi)}</strong> from{' '}
              {formatDate(from)}, then grows {Number(pct)}% each year.{' '}
            </>
          )}
          Loan ends <strong>{formatDate(preview.closure)}</strong>
          {preview.monthsSaved > 0 && <> ({preview.monthsSaved} months sooner)</>}, saving{' '}
          <strong>{formatCurrency(preview.interestSaved)}</strong> in interest.
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!preview || !!isApplied}
          onClick={() => onChange({ ...loan, emiStepUp: { pct: Number(pct), from } })}
          className="cursor-pointer rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isApplied ? 'Added to my plan' : active ? 'Update my plan' : 'Add to my plan'}
        </button>
        {active && (
          <button
            type="button"
            onClick={() => onChange({ ...loan, emiStepUp: undefined })}
            className="cursor-pointer rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50"
          >
            Remove
          </button>
        )}
      </div>
      {active && (
        <p className="mt-2 text-xs text-slate-500">
          In your plan: {active.pct}% every year from {formatDate(active.from)}. All numbers and
          charts include it.
        </p>
      )}
    </ToolCard>
  );
};

import { useState, useEffect } from 'react';
import { FileText, ChevronUp } from 'lucide-react';
import type { LoanInput } from '../types/loan';
import { calculateEmi } from '../utils/amortization';

interface Props {
  loan: LoanInput | null;
  onSubmit: (loan: LoanInput) => void;
}

const formatCurrencyCompact = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(n);

export const LoanForm = ({ loan, onSubmit }: Props) => {
  const [principal, setPrincipal] = useState('');
  const [rate, setRate] = useState('');
  const [emi, setEmi] = useState('');
  const [emiDay, setEmiDay] = useState('5');
  const [startDate, setStartDate] = useState('');
  const [isCollapsed, setIsCollapsed] = useState(false);
  // 'emi': user knows their EMI. 'tenure': work the EMI out from the loan length.
  const [emiSource, setEmiSource] = useState<'emi' | 'tenure'>('emi');
  const [tenureYears, setTenureYears] = useState('20');

  const computedEmi =
    emiSource === 'tenure'
      ? calculateEmi(Number(principal), Number(rate), Math.round(Number(tenureYears) * 12))
      : 0;

  useEffect(() => {
    if (loan) {
      setPrincipal(String(loan.principal));
      setRate(String(loan.annualRate));
      setEmi(String(loan.emi));
      setEmiDay(String(loan.emiDebitDay));
      setStartDate(loan.startDate);
      // Saved loan: show results first; the form opens on tap.
      setIsCollapsed(true);
    }
  }, [loan]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      id: loan?.id || crypto.randomUUID(),
      principal: Number(principal),
      annualRate: Number(rate),
      emi: emiSource === 'tenure' ? computedEmi : Number(emi),
      emiDebitDay: Number(emiDay),
      emiStepUp: loan?.emiStepUp,
      startDate,
    });
    setIsCollapsed(true);
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20';
  const labelClass = 'block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5';

  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
      {/* Header — always visible, clickable to toggle */}
      <button
        type="button"
        onClick={() => setIsCollapsed(!isCollapsed)}
        className="cursor-pointer w-full flex items-center justify-between gap-3 p-4 sm:px-6 lg:px-8 sm:pt-6 lg:pt-8"
      >
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50">
            <FileText className="h-5 w-5 text-blue-600" strokeWidth={1.5} />
          </div>
          <div className="text-left">
            <h2 className="text-lg font-bold text-slate-900">Loan Details</h2>
            <p className="text-xs text-slate-500">
              {loan
                ? 'Tap to edit your loan information'
                : 'Enter your loan information to get started'}
            </p>
          </div>
        </div>
        <ChevronUp
          className={`h-5 w-5 text-slate-400 transition-transform duration-200 ${isCollapsed ? '' : 'rotate-180'}`}
          strokeWidth={2}
        />
      </button>

      {/* Collapsed summary strip */}
      {isCollapsed && loan && (
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 px-4 sm:px-6 lg:px-8 pb-4 text-sm text-slate-600">
          <span>
            <span className="text-slate-400 text-xs font-medium">Principal</span>{' '}
            {formatCurrencyCompact(loan.principal)}
          </span>
          <span>
            <span className="text-slate-400 text-xs font-medium">Rate</span> {loan.annualRate}%
          </span>
          <span>
            <span className="text-slate-400 text-xs font-medium">EMI</span>{' '}
            {formatCurrencyCompact(loan.emi)}
          </span>
          <span>
            <span className="text-slate-400 text-xs font-medium">Start</span> {loan.startDate}
          </span>
        </div>
      )}

      {/* Expandable form */}
      <div
        className={`grid transition-all duration-300 ease-in-out ${isCollapsed ? 'grid-rows-[0fr] opacity-0' : 'grid-rows-[1fr] opacity-100'}`}
      >
        <div className="overflow-hidden">
          <form onSubmit={handleSubmit} className="px-4 sm:px-6 lg:px-8 pb-4 sm:pb-6 lg:pb-8">
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className={labelClass}>Principal Amount</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    &#8377;
                  </span>
                  <input
                    type="number"
                    className={`${inputClass} pl-8`}
                    value={principal}
                    onChange={(e) => setPrincipal(e.target.value)}
                    placeholder="10,00,000"
                    required
                    min="1"
                  />
                </div>
              </div>
              <div>
                <label className={labelClass}>Starting Interest Rate</label>
                <div className="relative">
                  <input
                    type="number"
                    className={`${inputClass} pr-8`}
                    value={rate}
                    onChange={(e) => setRate(e.target.value)}
                    placeholder="8.5"
                    required
                    min="0.1"
                    max="50"
                    step="0.01"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                    %
                  </span>
                </div>
                <p className="mt-1 text-[10px] text-slate-400">
                  Rate at loan disbursal. Add rate changes below if it changed later.
                </p>
              </div>
              <div>
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <label className={`${labelClass} mb-0`}>
                    {emiSource === 'emi' ? 'Monthly EMI' : 'Loan Tenure'}
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (emiSource === 'tenure' && computedEmi > 0) setEmi(String(computedEmi));
                      setEmiSource(emiSource === 'emi' ? 'tenure' : 'emi');
                    }}
                    className="cursor-pointer text-xs font-medium text-blue-600 hover:text-blue-700"
                  >
                    {emiSource === 'emi' ? "Don't know your EMI?" : 'I know my EMI'}
                  </button>
                </div>
                {emiSource === 'emi' ? (
                  <div className="relative">
                    <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                      &#8377;
                    </span>
                    <input
                      type="number"
                      className={`${inputClass} pl-8`}
                      value={emi}
                      onChange={(e) => setEmi(e.target.value)}
                      placeholder="8,678"
                      required
                      min="1"
                    />
                  </div>
                ) : (
                  <>
                    <div className="relative">
                      <input
                        type="number"
                        className={`${inputClass} pr-16`}
                        value={tenureYears}
                        onChange={(e) => setTenureYears(e.target.value)}
                        placeholder="20"
                        required
                        min="1"
                        max="50"
                        step="0.5"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
                        years
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-500" aria-live="polite">
                      {computedEmi > 0 ? (
                        <>
                          Your EMI:{' '}
                          <span className="font-semibold text-slate-900">
                            {formatCurrencyCompact(computedEmi)}
                          </span>
                          /month
                        </>
                      ) : (
                        'Enter amount and rate to see your EMI'
                      )}
                    </p>
                  </>
                )}
              </div>
              <div>
                <label className={labelClass}>EMI Debit Day</label>
                <input
                  type="number"
                  className={inputClass}
                  value={emiDay}
                  onChange={(e) => setEmiDay(e.target.value)}
                  required
                  min="1"
                  max="28"
                />
              </div>
              <div>
                <label className={labelClass}>Loan Start Date</label>
                <input
                  type="date"
                  className={inputClass}
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  required
                />
              </div>
              <div className="flex items-end">
                <button
                  type="submit"
                  className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-blue-600 to-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-600/20 transition-all hover:shadow-lg hover:shadow-blue-600/30 hover:brightness-110 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 active:scale-[0.98]"
                >
                  {loan ? 'Update Analysis' : 'Analyse Loan'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

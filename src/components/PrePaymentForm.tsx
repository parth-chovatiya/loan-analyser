import { useState } from 'react';
import { Plus } from 'lucide-react';
import type { PrePayment, PrePaymentMode } from '../types/loan';

interface Props {
  onAdd: (pp: PrePayment) => void;
}

type RepeatChoice = 'once' | 'month' | 'year';

export const PrePaymentForm = ({ onAdd }: Props) => {
  const [date, setDate] = useState('');
  const [amount, setAmount] = useState('');
  const [repeat, setRepeat] = useState<RepeatChoice>('once');
  const [until, setUntil] = useState('');
  const [mode, setMode] = useState<PrePaymentMode>('tenure');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!date || !amount) return;
    onAdd({
      id: crypto.randomUUID(),
      date,
      amount: Number(amount),
      ...(mode === 'emi' && { mode }),
      ...(repeat !== 'once' && { repeat: { every: repeat, ...(until && { until }) } }),
    });
    setDate('');
    setAmount('');
    setUntil('');
  };

  const inputClass =
    'w-full rounded-xl border border-slate-200 bg-slate-50/50 px-4 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/20';
  const labelClass = 'block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5';

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className={labelClass} htmlFor="pp-date">
            {repeat === 'once' ? 'Date' : 'First payment'}
          </label>
          <input
            id="pp-date"
            type="date"
            className={inputClass}
            value={date}
            onChange={(e) => setDate(e.target.value)}
            required
          />
        </div>
        <div>
          <label className={labelClass} htmlFor="pp-amount">
            Amount
          </label>
          <div className="relative">
            <span className="absolute left-4 top-1/2 -translate-y-1/2 text-sm text-slate-400">
              &#8377;
            </span>
            <input
              id="pp-amount"
              type="number"
              className={`${inputClass} pl-8`}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="1,00,000"
              required
              min="1"
            />
          </div>
        </div>
        <div>
          <label className={labelClass} htmlFor="pp-repeat">
            How often
          </label>
          <select
            id="pp-repeat"
            className={inputClass}
            value={repeat}
            onChange={(e) => setRepeat(e.target.value as RepeatChoice)}
          >
            <option value="once">One time</option>
            <option value="month">Every month</option>
            <option value="year">Every year</option>
          </select>
        </div>
      </div>

      {repeat !== 'once' && (
        <div className="sm:w-1/3">
          <label className={labelClass} htmlFor="pp-until">
            Until <span className="normal-case font-normal tracking-normal">(optional)</span>
          </label>
          <input
            id="pp-until"
            type="date"
            className={inputClass}
            value={until}
            min={date || undefined}
            onChange={(e) => setUntil(e.target.value)}
          />
          <p className="mt-1 text-xs text-slate-400">
            Leave empty to keep paying until the loan ends.
          </p>
        </div>
      )}

      <fieldset>
        <legend className={labelClass}>After paying, I want to</legend>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {(
            [
              ['tenure', 'Finish the loan sooner', 'EMI stays the same. Saves the most interest.'],
              ['emi', 'Pay a lower EMI', 'Loan end date stays the same.'],
            ] as const
          ).map(([value, title, hint]) => (
            <label
              key={value}
              className={`cursor-pointer flex gap-3 rounded-xl border px-4 py-3 transition-colors ${
                mode === value
                  ? 'border-blue-500 bg-blue-50/60 ring-1 ring-blue-500/30'
                  : 'border-slate-200 hover:bg-slate-50'
              }`}
            >
              <input
                type="radio"
                name="pp-mode"
                value={value}
                checked={mode === value}
                onChange={() => setMode(value)}
                className="mt-1 accent-blue-600"
              />
              <span>
                <span className="block text-sm font-semibold text-slate-900">{title}</span>
                <span className="block text-xs text-slate-500">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <button
        type="submit"
        className="cursor-pointer inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-blue-700 hover:shadow-md active:scale-[0.98] sm:w-auto"
      >
        <Plus className="h-4 w-4" strokeWidth={2} />
        Add pre-payment
      </button>
    </form>
  );
};

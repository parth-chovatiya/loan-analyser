import { FileText, PiggyBank, CalendarCheck } from 'lucide-react';

const STEPS = [
  {
    icon: FileText,
    title: 'Enter your loan',
    body: 'Loan amount, interest rate, monthly EMI and start date. You can find these on your loan statement.',
  },
  {
    icon: CalendarCheck,
    title: 'See your loan-free date',
    body: 'Find out when your loan ends, how much interest you will pay, and how far along you are.',
  },
  {
    icon: PiggyBank,
    title: 'Find ways to save',
    body: 'Try extra payments and see how many months and how much interest you save.',
  },
];

export const GettingStarted = () => (
  <section aria-labelledby="how-it-works" className="space-y-3">
    <h2 id="how-it-works" className="px-1 text-sm font-semibold text-slate-500">
      How it works
    </h2>
    <ol className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
      {STEPS.map(({ icon: Icon, title, body }, i) => (
        <li
          key={title}
          className="flex gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-col sm:p-5"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Icon className="h-5 w-5" strokeWidth={1.75} />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {i + 1}. {title}
            </p>
            <p className="mt-1 text-sm text-slate-500">{body}</p>
          </div>
        </li>
      ))}
    </ol>
    <p className="px-1 text-xs text-slate-400">
      Your loan details are saved only in this browser. No sign-up needed.
    </p>
  </section>
);

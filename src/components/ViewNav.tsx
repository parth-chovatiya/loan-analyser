import { LayoutDashboard, PiggyBank, LineChart, Table2 } from 'lucide-react';

export type View = 'overview' | 'plan' | 'charts' | 'schedule';

const VIEWS: { id: View; label: string; hint: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Overview', hint: 'Your loan at a glance', icon: LayoutDashboard },
  { id: 'plan', label: 'Save Money', hint: 'Pre-pay, rate changes, what-if', icon: PiggyBank },
  { id: 'charts', label: 'Charts', hint: 'See how the loan shrinks', icon: LineChart },
  { id: 'schedule', label: 'Schedule', hint: 'Month-by-month table', icon: Table2 },
];

interface Props {
  active: View;
  onChange: (view: View) => void;
}

/**
 * One nav, two placements: a fixed bottom bar on phones (thumb reach),
 * a sticky tab strip under the header on larger screens.
 */
export const ViewNav = ({ active, onChange }: Props) => (
  <nav
    role="tablist"
    aria-label="Sections"
    className="z-40 max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:border-t max-sm:border-slate-200 max-sm:bg-white/95 max-sm:backdrop-blur-lg max-sm:pb-[env(safe-area-inset-bottom)] sm:sticky sm:top-16 sm:rounded-2xl sm:border sm:border-slate-200 sm:bg-white/90 sm:p-1.5 sm:shadow-sm sm:backdrop-blur-lg"
  >
    <div className="grid grid-cols-4 sm:gap-1.5">
      {VIEWS.map(({ id, label, hint, icon: Icon }) => {
        const selected = active === id;
        return (
          <button
            key={id}
            role="tab"
            id={`view-tab-${id}`}
            aria-selected={selected}
            aria-controls={`view-${id}`}
            onClick={() => onChange(id)}
            className={`cursor-pointer flex flex-col items-center gap-0.5 py-2 text-[11px] font-medium transition-colors sm:flex-row sm:justify-center sm:gap-2 sm:rounded-xl sm:px-3 sm:py-2.5 sm:text-sm ${
              selected
                ? 'text-blue-600 sm:bg-blue-600 sm:text-white sm:shadow-sm'
                : 'text-slate-500 hover:text-slate-800 sm:hover:bg-slate-100'
            }`}
          >
            <Icon className="h-5 w-5 sm:h-4 sm:w-4" strokeWidth={selected ? 2.25 : 1.75} />
            <span>{label}</span>
            <span className="sr-only">— {hint}</span>
          </button>
        );
      })}
    </div>
  </nav>
);

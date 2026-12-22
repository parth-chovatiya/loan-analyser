import { parseISO } from 'date-fns';
import type { PrePayment } from '../types/loan';
import { formatDateFull } from './formatters';

const safeDate = (iso: string | undefined): string | null =>
  iso && !Number.isNaN(parseISO(iso).getTime()) ? formatDateFull(iso) : null;

/**
 * Plain-language schedule, e.g. "Every year from 15 Mar 2026 until 15 Mar 2030".
 * Output is built only from parsed dates and fixed words, so it is safe to embed in HTML.
 */
export const describePrePayment = (pp: PrePayment): string => {
  const first = safeDate(pp.date) ?? 'Invalid date';
  if (!pp.repeat) return first;
  const every = pp.repeat.every === 'month' ? 'Every month' : 'Every year';
  const until = safeDate(pp.repeat.until);
  return `${every} from ${first}${until ? ` until ${until}` : ' until loan ends'}`;
};

export const describeMode = (pp: PrePayment): string =>
  pp.mode === 'emi' ? 'Lower EMI, same end date' : 'Same EMI, finish sooner';

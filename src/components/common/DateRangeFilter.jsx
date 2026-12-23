import { format, startOfMonth, startOfYear, subDays, endOfMonth, subMonths } from 'date-fns';
import { Calendar } from 'lucide-react';
import { cn } from '@/utils/helpers';

const f = (d) => format(d, 'yyyy-MM-dd');

export const DATE_PRESETS = [
  { key: 'today', label: 'Today', range: () => ({ from: f(new Date()), to: f(new Date()) }) },
  { key: '7d', label: '7 days', range: () => ({ from: f(subDays(new Date(), 6)), to: f(new Date()) }) },
  { key: '30d', label: '30 days', range: () => ({ from: f(subDays(new Date(), 29)), to: f(new Date()) }) },
  { key: 'month', label: 'This month', range: () => ({ from: f(startOfMonth(new Date())), to: f(new Date()) }) },
  { key: 'last_month', label: 'Last month', range: () => ({ from: f(startOfMonth(subMonths(new Date(), 1))), to: f(endOfMonth(subMonths(new Date(), 1))) }) },
  { key: '90d', label: '90 days', range: () => ({ from: f(subDays(new Date(), 89)), to: f(new Date()) }) },
  { key: 'year', label: 'This year', range: () => ({ from: f(startOfYear(new Date())), to: f(new Date()) }) },
];

export const defaultRange = (key = '30d') => ({ preset: key, ...DATE_PRESETS.find((p) => p.key === key).range() });

/** value: { preset, from, to } */
export function DateRangeFilter({ value, onChange, presets = ['today', '7d', '30d', 'month', '90d'], allowAll = false, className }) {
  const list = DATE_PRESETS.filter((p) => presets.includes(p.key));
  return (
    <div className={cn('flex flex-wrap items-center gap-2', className)}>
      <div className="flex overflow-hidden rounded-lg border border-slate-300 bg-white text-sm dark:border-slate-700 dark:bg-slate-900">
        {allowAll && (
          <button type="button" onClick={() => onChange({ preset: 'all', from: '', to: '' })} className={cn('px-3 py-2 font-medium', value.preset === 'all' ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800')}>
            All
          </button>
        )}
        {list.map((p) => (
          <button
            key={p.key}
            type="button"
            onClick={() => onChange({ preset: p.key, ...p.range() })}
            className={cn('border-l border-slate-200 px-3 py-2 font-medium first:border-l-0 dark:border-slate-700', value.preset === p.key ? 'bg-brand-600 text-white' : 'text-slate-600 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800')}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="flex items-center gap-1.5">
        <Calendar className="h-4 w-4 text-slate-400" />
        <input type="date" value={value.from || ''} max={value.to || undefined} onChange={(e) => onChange({ ...value, preset: 'custom', from: e.target.value })} className="input h-9 w-[140px]" aria-label="From date" />
        <span className="text-slate-400">–</span>
        <input type="date" value={value.to || ''} min={value.from || undefined} onChange={(e) => onChange({ ...value, preset: 'custom', to: e.target.value })} className="input h-9 w-[140px]" aria-label="To date" />
      </div>
    </div>
  );
}

/** Filter predicate for an ISO date string field */
export const inDateRange = (iso, { from, to } = {}) => {
  if (!iso) return false;
  const d = iso.slice(0, 10);
  return (!from || d >= from) && (!to || d <= to);
};

import { differenceInCalendarDays, parseISO } from 'date-fns';
import { Badge } from '@/components/common/ui';
import { formatDate } from '@/utils/helpers';

export const daysToExpiry = (iso) => (iso ? differenceInCalendarDays(parseISO(iso), new Date()) : null);

/** Expiry date with colour-coded urgency */
export function ExpiryBadge({ date, warnDays = 7 }) {
  if (!date) return <span className="text-slate-400">No expiry</span>;
  const d = daysToExpiry(date);
  const tone = d < 0 ? 'red' : d <= warnDays ? 'amber' : 'green';
  const label = d < 0 ? `Expired ${-d}d ago` : d === 0 ? 'Expires today' : `${d}d left`;
  return (
    <span className="inline-flex items-center gap-2">
      <span>{formatDate(date)}</span>
      <Badge tone={tone}>{label}</Badge>
    </span>
  );
}

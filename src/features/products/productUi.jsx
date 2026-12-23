import { Package, Scale, Hash, CalendarClock, Truck, Wrench, Smartphone } from 'lucide-react';
import { Badge } from '@/components/common/ui';
import { cn } from '@/utils/helpers';

/** Product image or a neutral placeholder */
export function ProductThumb({ product, size = 'sm', className }) {
  const img = product?.images?.[0];
  if (size === 'lg') {
    return (
      <div className={cn('flex aspect-[4/3] w-full items-center justify-center bg-slate-100 dark:bg-slate-800', className)}>
        {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : <Package className="h-10 w-10 text-slate-300 dark:text-slate-600" />}
      </div>
    );
  }
  const s = size === 'md' ? 'h-14 w-14' : 'h-10 w-10';
  return (
    <div className={cn('flex shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-slate-50 dark:bg-slate-800', s, className)}>
      {img ? <img src={img} alt="" className="h-full w-full object-cover" /> : <Package className="h-5 w-5 text-slate-300 dark:text-slate-600" />}
    </div>
  );
}

/** Compact badges describing how a product is tracked */
export function TrackingBadges({ product: p }) {
  const items = [
    p.trackSerial && { icon: Hash, label: 'Serial', tone: 'purple' },
    p.trackImei && { icon: Smartphone, label: 'IMEI', tone: 'purple' },
    p.trackBatch && { icon: CalendarClock, label: 'Batch', tone: 'amber' },
    p.isWeighted && { icon: Scale, label: 'Weighted', tone: 'blue' },
    p.requiresDelivery && { icon: Truck, label: 'Delivery', tone: 'gray' },
    p.requiresInstallation && { icon: Wrench, label: 'Install', tone: 'gray' },
  ].filter(Boolean);
  if (!items.length) return <span className="text-xs text-slate-400">Standard</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((i) => (
        <Badge key={i.label} tone={i.tone}>
          <i.icon className="h-3 w-3" />
          {i.label}
        </Badge>
      ))}
    </div>
  );
}

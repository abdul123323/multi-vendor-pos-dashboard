import { memo } from 'react';
import { Package, Layers, Hash, Scale } from 'lucide-react';
import { Skeleton } from '@/components/common/ui';
import { cn } from '@/utils/helpers';
import { isWeightUnit, stockAt } from '@/utils/pos';

const TONE = {
  red: 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-400',
  amber: 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-400',
  green: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
};

/** Product tiles for the POS terminal. `inCart` maps productId → qty already in the cart. */
export const PosProductGrid = memo(function PosProductGrid({ products, branchId, inCart, onSelect, money, loading }) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
        {Array.from({ length: 12 }).map((_, i) => <Skeleton key={i} className="h-44" />)}
      </div>
    );
  }
  if (!products.length) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <Package className="mb-3 h-10 w-10 text-slate-300" />
        <p className="font-medium text-slate-700 dark:text-slate-200">No products found</p>
        <p className="text-sm text-slate-500">Try a different search or category.</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5">
      {products.map((p) => {
        const stock = stockAt(p, branchId);
        const remaining = Math.max(0, +(stock - (inCart[p.id] || 0)).toFixed(3));
        const out = remaining <= 0;
        const tone = stock <= 0 ? 'red' : stock <= (p.minStock || 0) ? 'amber' : 'green';
        const weighted = isWeightUnit(p.unit);
        return (
          <button
            key={p.id}
            type="button"
            disabled={out}
            onClick={() => onSelect(p)}
            className={cn(
              'group relative flex flex-col overflow-hidden rounded-xl border bg-white text-left shadow-xs transition dark:border-slate-800 dark:bg-slate-900',
              out ? 'cursor-not-allowed opacity-55' : 'hover:-translate-y-0.5 hover:border-brand-300 hover:shadow-md focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:outline-none',
            )}
            title={out ? 'No stock available in this branch' : `Add ${p.name}`}
          >
            <div className="relative flex aspect-[16/10] items-center justify-center bg-slate-50 dark:bg-slate-800/60">
              {p.images?.[0] ? (
                <img src={p.images[0]} alt="" className="h-full w-full object-cover" loading="lazy" />
              ) : (
                <span className="text-2xl font-semibold text-slate-300 dark:text-slate-600">{p.name.split(' ').slice(0, 2).map((w) => w[0]).join('').toUpperCase()}</span>
              )}
              {inCart[p.id] > 0 && (
                <span className="absolute top-2 right-2 rounded-full bg-brand-600 px-2 py-0.5 text-xs font-semibold text-white shadow">
                  {+inCart[p.id].toFixed(3)}
                </span>
              )}
              <div className="absolute bottom-2 left-2 flex gap-1">
                {p.trackSerial && <Chip icon={Hash} label="Serial" />}
                {p.variations?.length > 0 && <Chip icon={Layers} label={`${p.variations.length} var.`} />}
                {weighted && <Chip icon={Scale} label={p.unit} />}
              </div>
            </div>
            <div className="flex flex-1 flex-col p-3">
              <p className="line-clamp-2 text-sm leading-snug font-medium text-slate-900 dark:text-white">{p.name}</p>
              <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">{p.sku}</p>
              <div className="mt-auto flex items-end justify-between gap-2 pt-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  {money(p.sellingPrice)}
                  {weighted && <span className="text-xs font-normal text-slate-500">/{p.unit}</span>}
                </span>
                <span className={cn('rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap', TONE[tone])}>
                  {stock <= 0 ? 'Out' : `${+remaining.toFixed(3)} ${weighted ? p.unit : 'left'}`}
                </span>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
});

const Chip = ({ icon: Icon, label }) => (
  <span className="inline-flex items-center gap-0.5 rounded bg-white/90 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-xs dark:bg-slate-900/90 dark:text-slate-300">
    <Icon className="h-3 w-3" />
    {label}
  </span>
);

import { Minus, Plus, Trash2, ShoppingCart, X, Hash, UserRound, StickyNote, PauseCircle, CreditCard } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { cn } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

/**
 * Right-hand cart panel. Pure presentation: all state lives in the Zustand
 * POS store and is passed in by PosPage.
 */
export function PosCart({
  items, totals, discount, customerId, customerOptions, note, money, taxName, pricesIncludeTax,
  onQty, onRemove, onRemoveSerial, onDiscount, onCustomer, onNote, onClear, onHold, onCheckout, checkoutDisabled, checkoutHint,
}) {
  return (
    <div className="flex h-full flex-col">
      {/* Customer */}
      <div className="border-b p-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <UserRound className="h-4 w-4 shrink-0 text-slate-400" />
          <select className="input h-9 py-0 text-sm" value={customerId || ''} onChange={(e) => onCustomer(e.target.value || null)} aria-label="Customer">
            <option value="">Walk-in Customer</option>
            {customerOptions.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
          </select>
        </div>
      </div>

      {/* Lines */}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {items.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center p-8 text-center">
            <div className="mb-3 rounded-full bg-slate-100 p-4 dark:bg-slate-800"><ShoppingCart className="h-7 w-7 text-slate-400" /></div>
            <p className="font-medium text-slate-700 dark:text-slate-200">Cart is empty</p>
            <p className="mt-1 text-sm text-slate-500">Scan a barcode or tap a product to start a sale.</p>
          </div>
        ) : (
          <ul className="divide-y dark:divide-slate-800">
            {items.map((i) => {
              const weighted = isWeightUnit(i.unit);
              return (
                <li key={i.key} className="px-3 py-3">
                  <div className="flex items-start gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug font-medium text-slate-900 dark:text-white">{i.name}</p>
                      <p className="text-xs text-slate-500">{money(i.price)}{weighted ? ` / ${i.unit}` : ''} · {i.sku}</p>
                    </div>
                    <button type="button" onClick={() => onRemove(i.key)} className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" aria-label={`Remove ${i.name}`}>
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>

                  {i.trackSerial && i.serials?.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {i.serials.map((s) => (
                        <span key={s.id} className="inline-flex items-center gap-1 rounded-md bg-slate-100 py-0.5 pr-1 pl-1.5 font-mono text-[11px] text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          <Hash className="h-3 w-3" />{s.serial}
                          <button type="button" onClick={() => onRemoveSerial(i.key, s.id)} className="rounded p-0.5 hover:bg-slate-200 dark:hover:bg-slate-700" aria-label={`Remove serial ${s.serial}`}>
                            <X className="h-3 w-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-2 flex items-center justify-between gap-2">
                    {i.trackSerial ? (
                      <span className="text-xs text-slate-500">Qty {i.qty} · scan or tap the product to add another unit</span>
                    ) : weighted ? (
                      <div className="flex items-center gap-1.5">
                        <input
                          type="number" step="0.001" min="0" inputMode="decimal"
                          className="input h-8 w-24 px-2 text-right text-sm"
                          defaultValue={i.qty}
                          key={i.qty}
                          onBlur={(e) => Number(e.target.value) !== i.qty && onQty(i.key, Number(e.target.value))}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                          aria-label={`Quantity of ${i.name}`}
                        />
                        <span className="text-xs text-slate-500">{i.unit}</span>
                      </div>
                    ) : (
                      <div className="flex items-center rounded-lg border dark:border-slate-700">
                        <button type="button" onClick={() => onQty(i.key, i.qty - 1)} className="flex h-8 w-8 items-center justify-center rounded-l-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Decrease quantity"><Minus className="h-3.5 w-3.5" /></button>
                        <input
                          type="number" min="0" inputMode="numeric"
                          className="h-8 w-12 border-x bg-transparent text-center text-sm font-medium outline-none dark:border-slate-700 [&::-webkit-inner-spin-button]:appearance-none"
                          defaultValue={i.qty}
                          key={i.qty}
                          onBlur={(e) => Number(e.target.value) !== i.qty && onQty(i.key, Number(e.target.value))}
                          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
                          aria-label={`Quantity of ${i.name}`}
                        />
                        <button type="button" onClick={() => onQty(i.key, i.qty + 1)} className="flex h-8 w-8 items-center justify-center rounded-r-lg hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Increase quantity"><Plus className="h-3.5 w-3.5" /></button>
                      </div>
                    )}
                    <span className="text-sm font-semibold text-slate-900 dark:text-white">{money(i.price * i.qty)}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Totals */}
      <div className="border-t bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-900/60">
        <div className="mb-3 grid grid-cols-[1fr_auto] gap-2">
          <div className="flex min-w-0">
            <input
              type="number" min="0" step="0.01" inputMode="decimal"
              className="input h-9 min-w-0 rounded-r-none text-sm"
              placeholder="Discount"
              value={discount.value || ''}
              onChange={(e) => onDiscount({ ...discount, value: Math.max(0, Number(e.target.value) || 0) })}
              aria-label="Discount value"
            />
            <div className="flex shrink-0 overflow-hidden rounded-r-lg border border-l-0 border-slate-300 dark:border-slate-700">
              {[['percent', '%'], ['fixed', money(0).replace(/[\d.,\s\u00a0]/g, '') || '$']].map(([t, l]) => (
                <button key={t} type="button" onClick={() => onDiscount({ ...discount, type: t })} className={cn('min-w-9 px-2.5 text-xs font-semibold whitespace-nowrap', discount.type === t ? 'bg-brand-600 text-white' : 'bg-white text-slate-600 hover:bg-slate-50 dark:bg-slate-900 dark:text-slate-300')}>
                  {l}
                </button>
              ))}
            </div>
          </div>
          <div className="relative">
            <StickyNote className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input className="input h-9 w-32 pl-8 text-sm xl:w-36" placeholder="Note" value={note} onChange={(e) => onNote(e.target.value)} aria-label="Sale note" />
          </div>
        </div>

        <dl className="space-y-1 text-sm">
          <Line label={`Subtotal (${+totals.itemCount.toFixed(3)} ${totals.itemCount === 1 ? 'item' : 'items'})`} value={money(totals.subtotal)} />
          {totals.discountTotal > 0 && <Line label={`Discount${discount.type === 'percent' ? ` (${discount.value}%)` : ''}`} value={`−${money(totals.discountTotal)}`} className="text-emerald-600" />}
          <Line label={`${taxName}${pricesIncludeTax ? ' (included)' : ''}`} value={money(totals.taxTotal)} />
          <div className="flex items-center justify-between border-t pt-2 dark:border-slate-700">
            <dt className="text-base font-semibold text-slate-900 dark:text-white">Grand total</dt>
            <dd className="text-xl font-bold text-slate-900 dark:text-white">{money(totals.total)}</dd>
          </div>
        </dl>

        <div className="mt-3 grid grid-cols-[auto_auto_1fr] gap-2">
          <Button variant="secondary" size="lg" icon={Trash2} onClick={onClear} disabled={!items.length} aria-label="Clear cart" title="Clear cart" className="px-3.5" />
          <Button variant="secondary" size="lg" icon={PauseCircle} onClick={onHold} disabled={!items.length} title="Hold cart (F8)" className="px-3.5">
            <span className="hidden sm:inline">Hold</span>
          </Button>
          <Button size="lg" icon={CreditCard} onClick={onCheckout} disabled={checkoutDisabled} title={checkoutHint || 'Checkout (F9)'}>
            Pay {money(totals.total)}
          </Button>
        </div>
        {checkoutHint && items.length > 0 && <p className="mt-2 text-xs text-red-600">{checkoutHint}</p>}
      </div>
    </div>
  );
}

const Line = ({ label, value, className }) => (
  <div className={cn('flex justify-between text-slate-600 dark:text-slate-400', className)}>
    <dt>{label}</dt>
    <dd className="font-medium">{value}</dd>
  </div>
);

import { useEffect, useMemo, useState } from 'react';
import { Check, Scale, Search } from 'lucide-react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/ui';
import { Input } from '@/components/forms/fields';
import { cn, formatDate, round2 } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

/**
 * Collects whatever a product needs before it can go into the cart:
 *  - a variation (when the product has variations)
 *  - a serial / IMEI (serialized electronics & appliances)
 *  - a weight / volume (kg, g, l products)
 *
 * request: { product, variation?, serial?, available, serials: [] (in-stock serials at branch, not in cart) }
 * onConfirm({ product, variation, serial, qty })
 */
export function AddItemModal({ request, onClose, onConfirm, money }) {
  const product = request?.product;
  const [variationId, setVariationId] = useState('');
  const [serialId, setSerialId] = useState('');
  const [qty, setQty] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!request) return;
    setVariationId(request.variation?.id || (request.product.variations?.length ? '' : ''));
    setSerialId(request.serial?.id || '');
    setQty(isWeightUnit(request.product.unit) ? '' : '1');
    setQuery('');
    setError('');
  }, [request]);

  const serials = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (request?.serials || []).filter((s) => !q || s.serial.toLowerCase().includes(q) || (s.imei || '').includes(q));
  }, [request, query]);

  if (!product) return null;
  const variations = product.variations || [];
  const needsVariation = variations.length > 0;
  const needsSerial = !!product.trackSerial;
  const weighted = isWeightUnit(product.unit);
  const variation = variations.find((v) => v.id === variationId) || null;
  const unitPrice = round2(product.sellingPrice + (variation?.priceAdjustment || 0));

  const submit = (e) => {
    e?.preventDefault();
    if (needsVariation && !variation) return setError('Select a variation');
    if (needsSerial && !serialId) return setError('Select a serial number');
    const q = weighted ? Number(qty) : 1;
    if (weighted) {
      if (!(q > 0)) return setError(`Enter a ${product.unit === 'l' ? 'volume' : 'weight'} greater than zero`);
      if (q > request.available) return setError(`Only ${request.available} ${product.unit} available in this branch`);
    }
    onConfirm({ product, variation, serial: (request.serials || []).find((s) => s.id === serialId) || request.serial || null, qty: round2(q) });
  };

  return (
    <Modal
      open={!!request}
      onClose={onClose}
      title={product.name}
      description={`${product.sku} · ${money(unitPrice)}${weighted ? ` per ${product.unit}` : ''}`}
      size={needsSerial ? 'lg' : 'sm'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} icon={Check}>Add to cart</Button>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-5">
        {needsVariation && (
          <div>
            <p className="mb-2 text-sm font-medium text-slate-700 dark:text-slate-300">Variation</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {variations.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => { setVariationId(v.id); setError(''); }}
                  className={cn(
                    'flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-sm transition',
                    variationId === v.id ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20 dark:bg-brand-600/10' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700',
                  )}
                >
                  <span>
                    <span className="block font-medium">{v.name}</span>
                    <span className="text-xs text-slate-500">{v.sku}</span>
                  </span>
                  <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    {v.priceAdjustment ? `${v.priceAdjustment > 0 ? '+' : ''}${money(v.priceAdjustment)}` : 'Base price'}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        {needsSerial && (
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                Serial number <span className="font-normal text-slate-500">({request.serials?.length || 0} in stock at this branch)</span>
              </p>
            </div>
            <div className="relative mb-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input className="input pl-9" placeholder="Filter by serial or IMEI" value={query} onChange={(e) => setQuery(e.target.value)} />
            </div>
            {serials.length === 0 ? (
              <p className="rounded-lg border border-dashed py-6 text-center text-sm text-slate-500">No available serial numbers match.</p>
            ) : (
              <div className="max-h-64 divide-y overflow-y-auto rounded-lg border dark:divide-slate-800">
                {serials.map((s) => (
                  <label key={s.id} className={cn('flex cursor-pointer items-center gap-3 px-3 py-2.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800/50', serialId === s.id && 'bg-brand-50 dark:bg-brand-600/10')}>
                    <input type="radio" name="serial" className="accent-brand-600" checked={serialId === s.id} onChange={() => { setSerialId(s.id); setError(''); }} />
                    <span className="min-w-0 flex-1">
                      <span className="block font-mono font-medium">{s.serial}</span>
                      {s.imei && <span className="block font-mono text-xs text-slate-500">IMEI {s.imei}</span>}
                    </span>
                    {s.receivedAt && <span className="text-xs text-slate-500">Received {formatDate(s.receivedAt)}</span>}
                    {s.warrantyMonths ? <Badge tone="blue">{s.warrantyMonths}m warranty</Badge> : null}
                  </label>
                ))}
              </div>
            )}
          </div>
        )}

        {weighted && (
          <div>
            <Input
              label={`${product.unit === 'l' ? 'Volume' : 'Weight'} (${product.unit})`}
              type="number"
              step="0.001"
              min="0"
              inputMode="decimal"
              value={qty}
              onChange={(e) => { setQty(e.target.value); setError(''); }}
              prefix={<Scale className="h-4 w-4" />}
              hint={`Available: ${request.available} ${product.unit}`}
              autoFocus
            />
            <div className="mt-2 flex flex-wrap gap-2">
              {(product.unit === 'g' ? [100, 250, 500, 1000] : [0.25, 0.5, 1, 2, 5]).map((w) => (
                <button key={w} type="button" className="rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800" onClick={() => { setQty(String(w)); setError(''); }}>
                  {w} {product.unit}
                </button>
              ))}
            </div>
            {Number(qty) > 0 && <p className="mt-3 text-sm">Line total: <span className="font-semibold">{money(unitPrice * Number(qty))}</span></p>}
          </div>
        )}

        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700 dark:bg-red-500/10 dark:text-red-400">{error}</p>}
      </form>
    </Modal>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { Modal } from '@/components/modals/Modal';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/forms/fields';
import { Badge } from '@/components/common/ui';
import { productHooks, useAdjustStock, useSerials } from '@/hooks/useData';
import { useLookups } from '@/hooks/useLookups';
import { useAuthStore } from '@/store/authStore';
import { stockAt } from '@/utils/pos';
import { cn, formatNumber } from '@/utils/helpers';

const REASONS = {
  in: ['Stock received', 'Found during count', 'Customer return (no invoice)', 'Correction', 'Other'],
  out: ['Damaged', 'Expired', 'Theft / loss', 'Internal use', 'Found during count', 'Correction', 'Other'],
};

/**
 * Stock In / Stock Out / Adjustment dialog. Handles standard, weighted,
 * batch-tracked (batch no. + expiry) and serialized (serial entry / selection) products.
 * kind: 'stock' (Stock In/Out) | 'adjustment'
 */
export function StockAdjustModal({ open, onClose, productId: fixedProductId, kind = 'adjustment', direction: initialDir = 'in' }) {
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const { branchOptions, branchMap } = useLookups();
  const { data: products = [] } = productHooks.useList();
  const { data: serials = [] } = useSerials();
  const [form, setForm] = useState({});
  const [errors, setErrors] = useState({});
  const adjust = useAdjustStock({ onSuccess: () => onClose() });

  useEffect(() => {
    if (open) {
      setForm({ productId: fixedProductId || '', branchId: activeBranchId || '', direction: initialDir, qty: '', reason: REASONS[initialDir][0], note: '', batchNo: '', expiryDate: '', serialText: '', serialIds: [] });
      setErrors({});
    }
  }, [open, fixedProductId, activeBranchId, initialDir]);

  const product = products.find((p) => p.id === form.productId);
  const available = product ? stockAt(product, form.branchId) : 0;
  const branchSerials = useMemo(() => serials.filter((s) => s.productId === form.productId && s.branchId === form.branchId && s.status === 'in_stock'), [serials, form.productId, form.branchId]);
  const set = (k, val) => {
    setForm((f) => ({ ...f, [k]: val, ...(k === 'direction' ? { reason: REASONS[val][0], serialIds: [] } : {}), ...(k === 'productId' || k === 'branchId' ? { serialIds: [] } : {}) }));
    setErrors((er) => ({ ...er, [k]: undefined }));
  };

  const parsedSerials = form.serialText
    ?.split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [serial, imei] = l.split(/[,;\t]/).map((x) => x?.trim());
      return { serial, imei: imei || '' };
    }) || [];

  const submit = () => {
    const er = {};
    if (!form.productId) er.productId = 'Select a product';
    if (!form.branchId) er.branchId = 'Select a branch';
    if (product?.trackSerial) {
      if (form.direction === 'in' && !parsedSerials.length) er.serialText = 'Enter at least one serial number';
      if (form.direction === 'out' && !form.serialIds.length) er.serialIds = 'Select serial numbers';
    } else {
      const q = Number(form.qty);
      if (!(q > 0)) er.qty = 'Enter a quantity greater than zero';
      else if (form.direction === 'out' && q > available) er.qty = `Only ${formatNumber(available, 2)} available`;
      else if (!product?.isWeighted && !Number.isInteger(q)) er.qty = 'Whole numbers only for this unit';
    }
    if (product?.trackBatch && form.direction === 'in' && !form.expiryDate) er.expiryDate = 'Expiry date is required for batch products';
    setErrors(er);
    if (Object.keys(er).length) return;
    adjust.mutate({
      productId: form.productId, branchId: form.branchId, direction: form.direction, kind, qty: Number(form.qty), reason: form.reason, note: form.note,
      batchNo: form.batchNo, expiryDate: form.expiryDate ? new Date(`${form.expiryDate}T00:00:00`).toISOString() : undefined,
      serials: parsedSerials, serialIds: form.serialIds,
    });
  };

  const title = kind === 'stock' ? (form.direction === 'in' ? 'Stock in' : 'Stock out') : 'Stock adjustment';
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      description={kind === 'stock' ? 'Record goods entering or leaving a branch.' : 'Correct stock levels after a count, damage or loss.'}
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>Cancel</Button>
          <Button onClick={submit} loading={adjust.isPending} variant={form.direction === 'out' ? 'danger' : 'primary'}>{form.direction === 'in' ? 'Add stock' : 'Remove stock'}</Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="flex rounded-lg border p-1 sm:col-span-2">
          {['in', 'out'].map((d) => (
            <button key={d} type="button" onClick={() => set('direction', d)} className={cn('flex-1 rounded-md py-2 text-sm font-medium', form.direction === d ? (d === 'in' ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white') : 'text-slate-600 dark:text-slate-300')}>
              {d === 'in' ? 'Increase (+)' : 'Decrease (−)'}
            </button>
          ))}
        </div>
        <Select label="Product" required className="sm:col-span-2" disabled={!!fixedProductId} value={form.productId || ''} onChange={(e) => set('productId', e.target.value)} placeholder="Select product" error={errors.productId} options={products.filter((p) => p.status !== 'archived').map((p) => ({ value: p.id, label: `${p.name} · ${p.sku}` }))} />
        <Select label="Branch" required value={form.branchId || ''} onChange={(e) => set('branchId', e.target.value)} placeholder="Select branch" options={branchOptions} error={errors.branchId} />
        <div>
          <p className="label">Current stock</p>
          <p className="flex h-10 items-center text-sm font-semibold">{product ? `${formatNumber(available, 2)} ${product.unit}` : '—'} {product && <span className="ml-2 text-xs font-normal text-slate-500">at {branchMap[form.branchId]?.name}</span>}</p>
        </div>

        {product?.trackSerial ? (
          form.direction === 'in' ? (
            <Textarea label="Serial numbers" required rows={5} className="sm:col-span-2" placeholder={product.trackImei ? 'One per line: SERIAL, IMEI' : 'One serial number per line'} hint={`${parsedSerials.length} unit(s) will be added`} error={errors.serialText} value={form.serialText} onChange={(e) => set('serialText', e.target.value)} />
          ) : (
            <div className="sm:col-span-2">
              <p className="label">Select units to remove <span className="text-red-500">*</span></p>
              {branchSerials.length ? (
                <div className="scrollbar-thin grid max-h-48 gap-1.5 overflow-y-auto rounded-lg border p-2 sm:grid-cols-2">
                  {branchSerials.map((s) => (
                    <label key={s.id} className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                      <input type="checkbox" className="accent-brand-600" checked={form.serialIds.includes(s.id)} onChange={(e) => set('serialIds', e.target.checked ? [...form.serialIds, s.id] : form.serialIds.filter((x) => x !== s.id))} />
                      <span className="font-mono text-xs">{s.serial}</span>
                      {s.imei && <Badge>IMEI {s.imei.slice(-4)}</Badge>}
                    </label>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">No serialized units in stock at this branch.</p>
              )}
              {errors.serialIds && <p className="mt-1 text-xs text-red-600">{errors.serialIds}</p>}
            </div>
          )
        ) : (
          <Input label={`Quantity${product ? ` (${product.unit})` : ''}`} type="number" step={product?.isWeighted ? '0.001' : '1'} min="0" required value={form.qty} onChange={(e) => set('qty', e.target.value)} error={errors.qty} />
        )}

        {product?.trackBatch && form.direction === 'in' && (
          <>
            <Input label="Batch number" placeholder="Auto-generated if empty" value={form.batchNo} onChange={(e) => set('batchNo', e.target.value)} />
            <Input label="Expiry date" type="date" required value={form.expiryDate} onChange={(e) => set('expiryDate', e.target.value)} error={errors.expiryDate} />
          </>
        )}
        {product?.trackBatch && form.direction === 'out' && <p className="text-xs text-slate-500 sm:col-span-2">Stock is removed from the earliest-expiring batches first (FEFO).</p>}

        <Select label="Reason" value={form.reason || ''} onChange={(e) => set('reason', e.target.value)} options={(REASONS[form.direction] || []).map((r) => ({ value: r, label: r }))} />
        <Textarea label="Note" rows={2} className="sm:col-span-2" value={form.note} onChange={(e) => set('note', e.target.value)} />
      </div>
    </Modal>
  );
}

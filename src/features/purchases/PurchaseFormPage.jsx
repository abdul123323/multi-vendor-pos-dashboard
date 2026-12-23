import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Package, Plus, Search, Trash2, Save, Send } from 'lucide-react';
import { Card, CardHeader, EmptyState, ErrorState, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Select, Textarea } from '@/components/forms/fields';
import { productHooks, useCreatePurchase, usePurchase, useUpdatePurchase } from '@/hooks/useData';
import { useLookups, useMoney, useSupplierOptions } from '@/hooks/useLookups';
import { useActiveBranch } from '@/hooks/useBranch';
import { opt, req } from '@/utils/validation';
import { cn, round2 } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

const schema = z
  .object({
    supplierId: req('Supplier'),
    branchId: req('Branch'),
    items: z
      .array(
        z.object({
          productId: z.string().min(1),
          qty: z.number({ error: 'Enter qty' }).positive('Qty must be > 0'),
          cost: z.number({ error: 'Enter cost' }).min(0, 'Cost cannot be negative'),
        }),
      )
      .min(1, 'Add at least one product'),
    taxRate: z.number({ error: 'Enter a number' }).min(0).max(100, 'Max 100%'),
    shipping: z.number({ error: 'Enter a number' }).min(0, 'Cannot be negative'),
    expectedDate: opt,
    note: opt,
    status: z.enum(['draft', 'ordered']),
    paidAmount: z.number({ error: 'Enter a number' }).min(0, 'Cannot be negative'),
  });

const numOpt = { valueAsNumber: true };

export default function PurchaseFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const money = useMoney();
  const { branchId: activeBranchId } = useActiveBranch();
  const { branchOptions } = useLookups();
  const supplierOptions = useSupplierOptions();
  const { data: products = [], isLoading: pl } = productHooks.useList();
  const { data: existing, isLoading: el, error: ee, refetch } = usePurchase(id);
  const create = useCreatePurchase({ onSuccess: (d) => navigate(`/app/purchases/${d.id}`) });
  const update = useUpdatePurchase({ onSuccess: (d) => navigate(`/app/purchases/${d.id}`) });

  const { register, control, handleSubmit, reset, setValue, getValues, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { supplierId: '', branchId: activeBranchId || '', items: [], taxRate: 0, shipping: 0, expectedDate: '', note: '', status: 'ordered', paidAmount: 0 },
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'items' });
  const watched = useWatch({ control, name: ['items', 'taxRate', 'shipping', 'paidAmount'] });

  useEffect(() => {
    if (!existing) return;
    reset({
      supplierId: existing.supplierId,
      branchId: existing.branchId,
      items: existing.items.map((i) => ({ productId: i.productId, qty: i.qty, cost: i.cost })),
      taxRate: existing.taxRate || 0,
      shipping: existing.shipping || 0,
      expectedDate: existing.expectedDate ? existing.expectedDate.slice(0, 10) : '',
      note: existing.note || '',
      status: 'draft',
      paidAmount: existing.paidAmount || 0,
    });
  }, [existing, reset]);

  useEffect(() => {
    if (!isEdit && activeBranchId && !getValues('branchId')) setValue('branchId', activeBranchId);
  }, [activeBranchId, isEdit, getValues, setValue]);

  const productMap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const [items = [], taxRate, shipping, paidAmount] = watched;
  const subtotal = round2(items.reduce((a, i) => a + (Number(i.qty) || 0) * (Number(i.cost) || 0), 0));
  const tax = round2(subtotal * ((Number(taxRate) || 0) / 100));
  const total = round2(subtotal + tax + (Number(shipping) || 0));
  const due = round2(Math.max(0, total - (Number(paidAmount) || 0)));

  const addProduct = (p) => {
    const idx = getValues('items').findIndex((i) => i.productId === p.id);
    if (idx >= 0) {
      setValue(`items.${idx}.qty`, round2((Number(getValues(`items.${idx}.qty`)) || 0) + 1), { shouldValidate: true });
    } else {
      append({ productId: p.id, qty: 1, cost: p.costPrice || 0 });
    }
  };

  const onSubmit = (values, statusOverride) => {
    const data = { ...values, status: statusOverride || values.status, paidAmount: Math.min(values.paidAmount, total), expectedDate: values.expectedDate || null };
    if (isEdit) return update.mutateAsync({ id, data });
    return create.mutateAsync(data);
  };

  if (isEdit && el) return <PageSkeleton />;
  if (isEdit && ee) return <ErrorState error={ee} onRetry={refetch} />;
  if (isEdit && existing && existing.status !== 'draft') {
    return (
      <Card>
        <EmptyState title="This purchase can no longer be edited" description={`${existing.poNumber} is ${existing.status}. Only draft purchase orders can be edited.`} action={<Button onClick={() => navigate(`/app/purchases/${id}`)}>View purchase</Button>} />
      </Card>
    );
  }

  const saving = create.isPending || update.isPending;

  return (
    <form onSubmit={handleSubmit((v) => onSubmit(v))} className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/purchases" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Purchases</Link>}
        title={isEdit ? `Edit ${existing?.poNumber || 'purchase'}` : 'Create purchase order'}
        description="Select a supplier, add products and quantities, then save as draft or place the order."
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button variant="secondary" icon={Save} loading={saving} onClick={handleSubmit((v) => onSubmit(v, 'draft'))}>Save draft</Button>
            <Button icon={Send} loading={saving} onClick={handleSubmit((v) => onSubmit(v, 'ordered'))}>Place order</Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader title="Order details" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Select label="Supplier" required placeholder="Select supplier" options={supplierOptions} error={errors.supplierId} {...register('supplierId')} />
              <Select label="Receiving branch" required placeholder="Select branch" options={branchOptions} error={errors.branchId} {...register('branchId')} />
              <Input label="Expected delivery" type="date" {...register('expectedDate')} />
            </div>
          </Card>

          <Card className="overflow-visible">
            <CardHeader title="Products" subtitle={`${fields.length} line(s)`} action={<ProductPicker products={products} loading={pl} onPick={addProduct} money={money} />} />
            {fields.length === 0 ? (
              <EmptyState icon={Package} title="No products added" description="Search and add products using the picker above." className="py-10" />
            ) : (
              <div className="scrollbar-thin overflow-x-auto">
                <table className="w-full min-w-[620px]">
                  <thead className="border-b bg-slate-50/80 dark:bg-slate-900/60">
                    <tr>
                      <th className="th">Product</th>
                      <th className="th w-32 text-right">Quantity</th>
                      <th className="th w-36 text-right">Unit cost</th>
                      <th className="th w-32 text-right">Line total</th>
                      <th className="th w-12" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {fields.map((f, idx) => {
                      const p = productMap[f.productId];
                      const line = items[idx] || {};
                      const err = errors.items?.[idx];
                      return (
                        <tr key={f.id} className="align-top">
                          <td className="td">
                            <p className="font-medium text-slate-900 dark:text-white">{p?.name || 'Unknown product'}</p>
                            <p className="text-xs text-slate-500">
                              <span className="font-mono">{p?.sku}</span> · {p?.unit}
                              {p?.trackSerial ? ' · serialized' : ''}
                              {p?.trackBatch ? ' · batch tracked' : ''}
                            </p>
                          </td>
                          <td className="td">
                            <input type="number" step={isWeightUnit(p?.unit) ? '0.001' : '1'} min="0" className={cn('input h-9 text-right', err?.qty && 'border-red-400')} {...register(`items.${idx}.qty`, numOpt)} aria-label="Quantity" />
                            {err?.qty && <p className="mt-1 text-right text-xs text-red-600">{err.qty.message}</p>}
                          </td>
                          <td className="td">
                            <input type="number" step="0.01" min="0" className={cn('input h-9 text-right', err?.cost && 'border-red-400')} {...register(`items.${idx}.cost`, numOpt)} aria-label="Unit cost" />
                            {err?.cost && <p className="mt-1 text-right text-xs text-red-600">{err.cost.message}</p>}
                          </td>
                          <td className="td text-right font-medium tabular-nums">{money((Number(line.qty) || 0) * (Number(line.cost) || 0))}</td>
                          <td className="td text-right">
                            <button type="button" onClick={() => remove(idx)} className="rounded-md p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10" aria-label="Remove line">
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {errors.items?.message && <p className="border-t px-5 py-3 text-sm text-red-600">{errors.items.message}</p>}
            {errors.items?.root?.message && <p className="border-t px-5 py-3 text-sm text-red-600">{errors.items.root.message}</p>}
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="lg:sticky lg:top-20">
            <CardHeader title="Summary" />
            <div className="space-y-4 p-5">
              <div className="grid grid-cols-2 gap-3">
                <Input label="Tax rate" type="number" step="0.01" suffix="%" error={errors.taxRate} {...register('taxRate', numOpt)} />
                <Input label="Shipping" type="number" step="0.01" error={errors.shipping} {...register('shipping', numOpt)} />
              </div>
              <Input label="Amount paid now" type="number" step="0.01" error={errors.paidAmount} hint="Advance payment to supplier (optional)" {...register('paidAmount', numOpt)} />
              <dl className="space-y-1.5 border-t pt-4 text-sm">
                <Row label="Subtotal" value={money(subtotal)} />
                <Row label={`Tax (${Number(taxRate) || 0}%)`} value={money(tax)} />
                <Row label="Shipping" value={money(Number(shipping) || 0)} />
                <Row label="Total" value={money(total)} strong />
                <Row label="Paid" value={money(Math.min(Number(paidAmount) || 0, total))} />
                <Row label="Balance payable" value={money(due)} danger={due > 0} />
              </dl>
              <Textarea label="Note / reference" rows={2} placeholder="Supplier quote no., terms… (printed on the PO)" {...register('note')} />
            </div>
          </Card>
        </div>
      </div>
    </form>
  );
}

function Row({ label, value, strong, danger }) {
  return (
    <div className={cn('flex justify-between gap-4', strong ? 'border-t pt-2 text-base font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300', danger && 'font-semibold text-red-600 dark:text-red-400')}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

/** Searchable product picker */
function ProductPicker({ products, loading, onPick, money }) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const term = q.trim().toLowerCase();
  const results = products
    .filter((p) => p.status !== 'archived')
    .filter((p) => !term || p.name.toLowerCase().includes(term) || p.sku?.toLowerCase().includes(term) || String(p.barcode || '').includes(term))
    .slice(0, 10);

  const pick = (p) => {
    onPick(p);
    setQ('');
  };

  return (
    <div ref={ref} className="relative w-full sm:w-80">
      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        value={q}
        onChange={(e) => { setQ(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            const exact = products.find((p) => String(p.barcode) === q.trim() || p.sku?.toLowerCase() === term);
            if (exact) pick(exact);
            else if (results.length === 1) pick(results[0]);
          }
          if (e.key === 'Escape') setOpen(false);
        }}
        placeholder="Add product by name, SKU or barcode…"
        className="input pl-9"
        aria-label="Search products to add"
      />
      {open && (
        <div className="animate-in absolute right-0 z-30 mt-1.5 max-h-80 w-full overflow-y-auto rounded-lg border bg-white py-1 shadow-lg sm:w-[26rem] dark:border-slate-700 dark:bg-slate-900">
          {loading ? (
            <p className="px-4 py-3 text-sm text-slate-500">Loading products…</p>
          ) : results.length ? (
            results.map((p) => (
              <button key={p.id} type="button" onClick={() => pick(p)} className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">{p.name}</p>
                  <p className="font-mono text-xs text-slate-500">{p.sku}</p>
                </div>
                <div className="flex items-center gap-2 text-right">
                  <span className="text-xs text-slate-500">Cost {money(p.costPrice)}</span>
                  <Plus className="h-4 w-4 text-brand-600" />
                </div>
              </button>
            ))
          ) : (
            <p className="px-4 py-3 text-sm text-slate-500">No products match “{q}”.</p>
          )}
        </div>
      )}
    </div>
  );
}

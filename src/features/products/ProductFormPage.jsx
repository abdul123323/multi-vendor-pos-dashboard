import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm, Controller, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Plus, RefreshCw, Save, Trash2, Wand2 } from 'lucide-react';
import { productHooks, useGenerateBarcode } from '@/hooks/useData';
import { useBusinessType, useLookups, useMoney } from '@/hooks/useLookups';
import { useAuthStore } from '@/store/authStore';
import { Card, CardHeader, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { BarcodeSvg } from '@/components/common/BarcodeSvg';
import { Input, Select, Textarea, Switch, ImageUpload } from '@/components/forms/fields';
import { UNITS } from '@/utils/constants';
import { round2 } from '@/utils/helpers';
import { req, opt, num, optNum } from '@/utils/validation';

const schema = z
  .object({
    name: req('Product name'),
    sku: req('SKU'),
    barcode: opt,
    description: opt,
    categoryId: req('Category'),
    subcategoryId: opt,
    brandId: opt,
    costPrice: num(0, 'Cost price'),
    sellingPrice: num(0, 'Selling price'),
    taxRate: optNum,
    unit: req('Unit'),
    minStock: num(0, 'Minimum stock'),
    status: z.enum(['active', 'inactive', 'archived']),
    images: z.array(z.string()).optional(),
    trackSerial: z.boolean(),
    trackImei: z.boolean(),
    trackBatch: z.boolean(),
    isWeighted: z.boolean(),
    shelfLifeDays: optNum,
    warrantyMonths: optNum,
    requiresDelivery: z.boolean(),
    requiresInstallation: z.boolean(),
    variations: z.array(z.object({ id: z.string().optional(), name: req('Variation name'), sku: req('SKU'), barcode: opt, priceAdjustment: z.number({ error: 'Number' }) })).optional(),
    openingStock: z.object({ branchId: opt, qty: optNum, batchNo: opt, expiryDate: opt }).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.trackSerial && v.unit !== 'pcs') ctx.addIssue({ code: 'custom', path: ['unit'], message: 'Serialized products must use the Piece unit' });
    if (v.isWeighted && !['kg', 'g', 'l'].includes(v.unit)) ctx.addIssue({ code: 'custom', path: ['unit'], message: 'Weighted products must use kg, g or liter' });
    if (v.trackSerial && v.isWeighted) ctx.addIssue({ code: 'custom', path: ['isWeighted'], message: 'A product cannot be both serialized and weighted' });
    if (v.taxRate !== null && v.taxRate !== undefined && (v.taxRate < 0 || v.taxRate > 100)) ctx.addIssue({ code: 'custom', path: ['taxRate'], message: 'Between 0 and 100' });
  });

const defaultsFor = (type, branchId) => ({
  name: '', sku: '', barcode: '', description: '', categoryId: '', subcategoryId: '', brandId: '', costPrice: undefined, sellingPrice: undefined, taxRate: null,
  unit: type === 'grocery' ? 'kg' : 'pcs', minStock: 5, status: 'active', images: [],
  trackSerial: type === 'electronics' || type === 'appliances', trackImei: false, trackBatch: type === 'grocery', isWeighted: type === 'grocery',
  shelfLifeDays: type === 'grocery' ? 30 : null, warrantyMonths: type === 'electronics' ? 12 : type === 'appliances' ? 24 : null,
  requiresDelivery: type === 'appliances', requiresInstallation: false, variations: [], openingStock: { branchId: branchId || '', qty: null, batchNo: '', expiryDate: '' },
});

export default function ProductFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const type = useBusinessType();
  const money = useMoney();
  const business = useAuthStore((s) => s.business);
  const activeBranchId = useAuthStore((s) => s.activeBranchId);
  const { categoryOptions, subcategoryOptions, brandOptions, branchOptions } = useLookups();
  const { data: product, isLoading } = productHooks.useGet(id);
  const create = productHooks.useCreate({ onSuccess: (p) => navigate(`/app/products/${p.id}`) });
  const update = productHooks.useUpdate({ onSuccess: () => navigate(`/app/products/${id}`) });
  const gen = useGenerateBarcode();

  const { register, handleSubmit, control, reset, watch, setValue, setError, formState: { errors: e } } = useForm({ resolver: zodResolver(schema), defaultValues: defaultsFor(type, activeBranchId) });
  const variations = useFieldArray({ control, name: 'variations' });

  useEffect(() => {
    if (product) reset({ ...defaultsFor(type), ...product, subcategoryId: product.subcategoryId || '', brandId: product.brandId || '' });
  }, [product, reset, type]);

  const v = watch();
  const margin = v.sellingPrice > 0 && v.costPrice >= 0 ? round2(((v.sellingPrice - v.costPrice) / v.sellingPrice) * 100) : null;
  const subOptions = subcategoryOptions(v.categoryId);

  if (isEdit && isLoading) return <PageSkeleton />;

  const genSku = () => {
    const prefix = (business?.name || 'SKU').replace(/[^A-Z]/g, '').slice(0, 2) || 'PR';
    const word = (v.name || 'ITEM').toUpperCase().replace(/[^A-Z0-9 ]/g, '').split(' ').filter(Boolean).map((w) => w.slice(0, 3)).join('').slice(0, 8);
    setValue('sku', `${prefix}-${word}-${Math.floor(100 + Math.random() * 900)}`, { shouldValidate: true });
  };
  const genBarcode = async () => setValue('barcode', await gen.mutateAsync('200'), { shouldValidate: true });

  const onSubmit = handleSubmit(async (values) => {
    const data = { ...values, brandId: values.brandId || '', subcategoryId: values.subcategoryId || '', taxRate: values.taxRate ?? null };
    if (isEdit || data.trackSerial) delete data.openingStock;
    try {
      if (isEdit) await update.mutateAsync({ id, data });
      else await create.mutateAsync(data);
    } catch (err) {
      Object.entries(err?.fieldErrors || {}).forEach(([k, m]) => setError(k, { message: m }));
    }
  });

  const sw = (name, label, description, disabled) => (
    <Controller name={name} control={control} render={({ field }) => <Switch label={label} description={description} checked={!!field.value} onChange={field.onChange} disabled={disabled} />} />
  );

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/products" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Products</Link>}
        title={isEdit ? `Edit ${product?.name}` : 'Add product'}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" icon={Save} loading={create.isPending || update.isPending}>{isEdit ? 'Save changes' : 'Create product'}</Button>
          </>
        }
      />
      <div className="grid gap-6 xl:grid-cols-3">
        <div className="space-y-6 xl:col-span-2">
          <Card>
            <CardHeader title="Basic information" />
            <div className="grid gap-4 p-5 sm:grid-cols-2">
              <Input label="Product name" required className="sm:col-span-2" error={e.name} {...register('name')} />
              <div className="flex items-end gap-2">
                <Input label="SKU" required className="flex-1" error={e.sku} {...register('sku')} />
                <Button variant="secondary" size="icon" onClick={genSku} title="Generate SKU" aria-label="Generate SKU"><Wand2 className="h-4 w-4" /></Button>
              </div>
              <div className="flex items-end gap-2">
                <Input label="Barcode" className="flex-1" error={e.barcode} placeholder="Scan or generate" data-scanner-input="false" {...register('barcode')} />
                <Button variant="secondary" size="icon" onClick={genBarcode} loading={gen.isPending} title="Generate EAN-13" aria-label="Generate barcode"><RefreshCw className="h-4 w-4" /></Button>
              </div>
              <Select label="Category" required options={categoryOptions} placeholder="Select category" error={e.categoryId} {...register('categoryId', { onChange: () => setValue('subcategoryId', '') })} />
              <Select label="Subcategory" options={subOptions} placeholder={subOptions.length ? 'None' : 'No subcategories'} disabled={!subOptions.length} {...register('subcategoryId')} />
              <Select label="Brand" options={brandOptions} placeholder="No brand" {...register('brandId')} />
              <Select label="Status" options={[{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }, { value: 'archived', label: 'Archived' }]} {...register('status')} />
              <Textarea label="Description" rows={3} className="sm:col-span-2" {...register('description')} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Pricing & tax" />
            <div className="grid gap-4 p-5 sm:grid-cols-3">
              <Input label="Cost price" type="number" step="0.01" required error={e.costPrice} {...register('costPrice', { valueAsNumber: true })} />
              <Input label="Selling price" type="number" step="0.01" required error={e.sellingPrice} hint={margin !== null ? `Margin ${margin}% · profit ${money((v.sellingPrice || 0) - (v.costPrice || 0))}` : undefined} {...register('sellingPrice', { valueAsNumber: true })} />
              <Input label="Tax rate" type="number" step="0.01" suffix="%" placeholder={`Default (${business?.taxRate ?? 0}%)`} error={e.taxRate} hint="Leave empty to use the business default" {...register('taxRate', { setValueAs: (x) => (x === '' || x === null ? null : Number(x)) })} />
              {margin !== null && margin < 0 && <p className="text-xs font-medium text-red-600 sm:col-span-3">Selling price is below cost.</p>}
            </div>
          </Card>

          <Card>
            <CardHeader title="Variations" subtitle="Optional sizes, colours or configurations sold under this product." action={<Button size="sm" variant="secondary" icon={Plus} onClick={() => variations.append({ name: '', sku: `${v.sku || 'SKU'}-${variations.fields.length + 1}`, barcode: '', priceAdjustment: 0 })}>Add variation</Button>} />
            {variations.fields.length ? (
              <div className="space-y-3 p-5">
                {variations.fields.map((f, i) => (
                  <div key={f.id} className="grid items-start gap-3 rounded-lg border p-3 sm:grid-cols-[1.4fr_1fr_1fr_0.8fr_auto]">
                    <Input placeholder="Name (e.g. Large / Red)" error={e.variations?.[i]?.name} {...register(`variations.${i}.name`)} />
                    <Input placeholder="SKU" error={e.variations?.[i]?.sku} {...register(`variations.${i}.sku`)} />
                    <Input placeholder="Barcode" {...register(`variations.${i}.barcode`)} />
                    <Input type="number" step="0.01" placeholder="+/- price" title="Price adjustment" error={e.variations?.[i]?.priceAdjustment} {...register(`variations.${i}.priceAdjustment`, { valueAsNumber: true })} />
                    <Button variant="ghost" size="icon" onClick={() => variations.remove(i)} aria-label="Remove variation"><Trash2 className="h-4 w-4 text-red-500" /></Button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="px-5 py-6 text-sm text-slate-500">No variations. The product is sold as a single item.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Images" />
            <div className="p-5">
              <Controller name="images" control={control} render={({ field }) => <ImageUpload multiple max={5} value={field.value} onChange={field.onChange} hint="Up to 5 images, 2 MB each. The first image is the cover." />} />
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Inventory" />
            <div className="grid gap-4 p-5 sm:grid-cols-2 xl:grid-cols-1">
              <Select label="Unit" required options={UNITS.map((u) => ({ value: u.value, label: u.label }))} error={e.unit} {...register('unit')} />
              <Input label="Minimum stock (alert level)" type="number" step="any" required error={e.minStock} {...register('minStock', { valueAsNumber: true })} />
            </div>
          </Card>

          <Card>
            <CardHeader title="Tracking" subtitle="Enable the controls your products need." />
            <div className="space-y-4 p-5">
              {sw('trackSerial', 'Serial number tracking', 'Each unit has a unique serial — select at checkout', isEdit && product?.trackSerial)}
              {v.trackSerial && sw('trackImei', 'IMEI tracking', 'For mobile phones and cellular devices')}
              {(v.trackSerial || type === 'electronics' || type === 'appliances') && <Input label="Warranty (months)" type="number" error={e.warrantyMonths} {...register('warrantyMonths', { setValueAs: (x) => (x === '' ? null : Number(x)) })} />}
              <div className="border-t" />
              {sw('trackBatch', 'Batch & expiry tracking', 'FEFO allocation at checkout')}
              {v.trackBatch && <Input label="Shelf life (days)" type="number" error={e.shelfLifeDays} {...register('shelfLifeDays', { setValueAs: (x) => (x === '' ? null : Number(x)) })} />}
              {sw('isWeighted', 'Sold by weight / volume', 'Quantity entered in kg, g or liters')}
              {e.isWeighted && <p className="text-xs text-red-600">{e.isWeighted.message}</p>}
              <div className="border-t" />
              {sw('requiresDelivery', 'Requires delivery', 'Creates a delivery record on sale')}
              {sw('requiresInstallation', 'Requires installation', 'Creates an installation record on sale')}
            </div>
          </Card>

          {!isEdit && !v.trackSerial && (
            <Card>
              <CardHeader title="Opening stock" subtitle="Optional starting quantity" />
              <div className="grid gap-4 p-5">
                <Select label="Branch" options={branchOptions} placeholder="Select branch" {...register('openingStock.branchId')} />
                <Input label={`Quantity (${v.unit})`} type="number" step="any" {...register('openingStock.qty', { setValueAs: (x) => (x === '' ? null : Number(x)) })} />
                {v.trackBatch && (
                  <>
                    <Input label="Batch number" placeholder="Auto if empty" {...register('openingStock.batchNo')} />
                    <Input label="Expiry date" type="date" {...register('openingStock.expiryDate')} />
                  </>
                )}
              </div>
            </Card>
          )}
          {!isEdit && v.trackSerial && <p className="rounded-lg bg-slate-100 p-3 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">Serialized stock is added through Inventory → Stock In or by receiving a purchase, where each serial number is captured.</p>}

          {v.barcode && (
            <Card>
              <CardHeader title="Barcode preview" />
              <div className="flex justify-center bg-white p-5"><BarcodeSvg value={v.barcode} format={/^\d{13}$/.test(v.barcode) ? 'EAN13' : 'CODE128'} height={50} /></div>
            </Card>
          )}
        </div>
      </div>
    </form>
  );
}

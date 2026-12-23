import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Monitor, Moon, Pencil, Plus, Star, Sun, Trash2, UserRound, X } from 'lucide-react';
import { Avatar, Badge, InfoList, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Select, Switch, Textarea, ImageUpload } from '@/components/forms/fields';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { DataTable } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { BarcodeSvg } from '@/components/common/BarcodeSvg';
import { Receipt } from '@/components/pos/Receipt';
import { branchHooks, useUpdateCurrentBusiness } from '@/hooks/useData';
import { useTableState } from '@/hooks/useTableState';
import { useAuthStore } from '@/store/authStore';
import { useUiStore } from '@/store/uiStore';
import { BUSINESS_TYPE_LABEL, PAYMENT_METHODS, ROLE_LABELS } from '@/utils/constants';
import { BARCODE_FORMATS } from '@/utils/barcode';
import { CURRENCIES, cn, formatDateTime, formatMoney, round2 } from '@/utils/helpers';
import { opt, optEmail, optPhone, req, status, STATUS_OPTIONS } from '@/utils/validation';
import { Grid, SettingsCard, SwitchGroup, useSettingsSection } from './SettingsForm';

const nums = (min, label, max) => z.number({ error: `${label} must be a number` }).min(min, `${label} must be at least ${min}`).max(max ?? Number.MAX_SAFE_INTEGER, `${label} must be at most ${max}`);
const SwitchField = ({ control, name, label, description }) => (
  <Controller name={name} control={control} render={({ field }) => <Switch label={label} description={description} checked={!!field.value} onChange={field.onChange} />} />
);

/* ------------------------------------------------------------------ */
/* Business profile & currency (stored on the business record)          */
/* ------------------------------------------------------------------ */
function useBusinessForm(business, { schema, pick }) {
  const setBusiness = useAuthStore((s) => s.setBusiness);
  const form = useForm({ resolver: zodResolver(schema), defaultValues: pick(business || {}) });
  const update = useUpdateCurrentBusiness({ onSuccess: (b) => setBusiness(b) });
  useEffect(() => {
    if (business) form.reset(pick(business));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [business]);
  const onSubmit = async (values) => {
    const saved = await update.mutateAsync(values);
    form.reset(pick(saved));
  };
  return { form, onSubmit, saving: update.isPending };
}

const profileSchema = z.object({
  name: req('Business name'),
  email: optEmail,
  phone: optPhone,
  website: opt,
  taxNumber: opt,
  logo: z.string().nullish(),
  address: z.object({ street: opt, city: opt, state: opt, zip: opt, country: opt }),
});
const pickProfile = (b) => ({
  name: b.name || '', email: b.email || '', phone: b.phone || '', website: b.website || '', taxNumber: b.taxNumber || '', logo: b.logo || '',
  address: { street: b.address?.street || '', city: b.address?.city || '', state: b.address?.state || '', zip: b.address?.zip || '', country: b.address?.country || '' },
});

export function BusinessProfileSection({ business }) {
  const { form, onSubmit, saving } = useBusinessForm(business, { schema: profileSchema, pick: pickProfile });
  const { register, control, formState: { errors } } = form;
  return (
    <SettingsCard title="Business profile" description="Shown on invoices, receipts and reports." form={form} onSubmit={onSubmit} saving={saving} aside={<Badge tone="indigo">{BUSINESS_TYPE_LABEL[business?.type] || 'Retail'}</Badge>}>
      <Controller name="logo" control={control} render={({ field }) => <ImageUpload label="Business logo" value={field.value} onChange={field.onChange} square />} />
      <Grid>
        <Input label="Business name" required error={errors.name} {...register('name')} />
        <Input label="Tax / registration number" error={errors.taxNumber} {...register('taxNumber')} />
        <Input label="Email" type="email" error={errors.email} {...register('email')} />
        <Input label="Phone" error={errors.phone} {...register('phone')} />
        <Input label="Website" placeholder="example.com" error={errors.website} {...register('website')} />
      </Grid>
      <div>
        <h4 className="mb-3 text-sm font-semibold text-slate-900 dark:text-white">Address</h4>
        <Grid>
          <Input label="Street" className="sm:col-span-2" {...register('address.street')} />
          <Input label="City" {...register('address.city')} />
          <Input label="State / province" {...register('address.state')} />
          <Input label="Postal code" {...register('address.zip')} />
          <Input label="Country" {...register('address.country')} />
        </Grid>
      </div>
    </SettingsCard>
  );
}

const currencySchema = z.object({ currency: req('Currency') });
export function CurrencySection({ business }) {
  const { form, onSubmit, saving } = useBusinessForm(business, { schema: currencySchema, pick: (b) => ({ currency: b.currency || 'USD' }) });
  const currency = form.watch('currency');
  const options = Object.entries(CURRENCIES).map(([code, c]) => ({ value: code, label: `${code} — ${c.symbol}` }));
  return (
    <SettingsCard title="Currency" description="Used for prices, totals and reports throughout the business." form={form} onSubmit={onSubmit} saving={saving}>
      <Grid>
        <Select label="Business currency" options={options} error={form.formState.errors.currency} {...form.register('currency')} />
        <div>
          <span className="label">Preview</span>
          <div className="rounded-lg border bg-slate-50 px-4 py-2.5 text-sm dark:bg-slate-800/50">
            <span className="font-semibold text-slate-900 tabular-nums dark:text-white">{formatMoney(1234567.891, currency)}</span>
            <span className="ml-3 text-slate-500">{formatMoney(9.5, currency)}</span>
          </div>
        </div>
      </Grid>
      <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">
        Changing the currency only changes how amounts are displayed. Existing prices are not converted.
      </p>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Store                                                                */
/* ------------------------------------------------------------------ */
const storeSchema = z.object({
  allowNegativeStock: z.boolean(),
  requireCustomer: z.boolean(),
  defaultPaymentMethod: z.string(),
  lowStockThresholdDays: nums(1, 'Threshold', 365),
  quickCashAmounts: z.array(z.number().positive()).max(8, 'Up to 8 quick amounts'),
});

export function StoreSection({ settings }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'store', {
    schema: storeSchema,
    toForm: (s) => ({ allowNegativeStock: !!s.allowNegativeStock, requireCustomer: !!s.requireCustomer, defaultPaymentMethod: s.defaultPaymentMethod || 'cash', lowStockThresholdDays: s.lowStockThresholdDays ?? 7, quickCashAmounts: s.quickCashAmounts || [] }),
  });
  const { register, control, formState: { errors } } = form;
  return (
    <SettingsCard title="Store settings" description="Checkout behaviour for the POS terminal." form={form} onSubmit={onSubmit} saving={saving}>
      <SwitchGroup>
        <SwitchField control={control} name="allowNegativeStock" label="Allow selling below zero stock" description="When off, checkout is blocked if a branch does not have enough stock." />
        <SwitchField control={control} name="requireCustomer" label="Require a customer on every sale" description="Cashiers must select a customer before completing checkout." />
      </SwitchGroup>
      <Grid>
        <Select label="Default payment method" options={PAYMENT_METHODS} {...register('defaultPaymentMethod')} />
        <Input label="Low-stock look-ahead (days)" type="number" min="1" error={errors.lowStockThresholdDays} hint="Used for low-stock forecasting alerts" {...register('lowStockThresholdDays', { valueAsNumber: true })} />
      </Grid>
      <Controller name="quickCashAmounts" control={control} render={({ field }) => <AmountChips value={field.value} onChange={field.onChange} error={errors.quickCashAmounts?.message} />} />
    </SettingsCard>
  );
}

function AmountChips({ value = [], onChange, error }) {
  const [draft, setDraft] = useState('');
  const add = () => {
    const n = round2(Number(draft));
    if (!(n > 0) || value.includes(n)) return setDraft('');
    onChange([...value, n].sort((a, b) => a - b));
    setDraft('');
  };
  return (
    <div>
      <span className="label">Quick cash buttons</span>
      <div className="flex flex-wrap items-center gap-2">
        {value.map((n) => (
          <span key={n} className="inline-flex items-center gap-1 rounded-lg border bg-slate-50 py-1 pr-1 pl-2.5 text-sm font-medium tabular-nums dark:bg-slate-800">
            {n}
            <button type="button" onClick={() => onChange(value.filter((x) => x !== n))} className="rounded p-0.5 text-slate-400 hover:bg-slate-200 hover:text-slate-700 dark:hover:bg-slate-700" aria-label={`Remove ${n}`}>
              <X className="h-3.5 w-3.5" />
            </button>
          </span>
        ))}
        <div className="flex items-center gap-1">
          <input type="number" min="0" step="0.01" value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), add())} placeholder="Amount" className="input h-8 w-28" aria-label="New quick cash amount" />
          <Button size="sm" variant="secondary" icon={Plus} onClick={add} disabled={!draft || value.length >= 8}>Add</Button>
        </div>
      </div>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : <p className="mt-1 text-xs text-slate-500">Shown as one-tap amounts in the POS cash payment panel (max 8).</p>}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Branches                                                             */
/* ------------------------------------------------------------------ */
const branchSchema = z.object({ name: req('Branch name'), code: req('Branch code'), address: req('Address'), phone: optPhone, manager: opt, isMain: z.boolean().optional(), status });
const branchFields = [
  { name: 'name', label: 'Branch name', required: true, placeholder: 'e.g. Downtown' },
  { name: 'code', label: 'Branch code', required: true, placeholder: 'e.g. TZ-04', hint: 'Used in invoice & transfer references' },
  { name: 'address', label: 'Address', required: true, full: true },
  { name: 'phone', label: 'Phone' },
  { name: 'manager', label: 'Branch manager' },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  { name: 'isMain', label: 'Main branch', type: 'switch', hint: 'The head office / default branch for new staff' },
];
const emptyBranch = { name: '', code: '', address: '', phone: '', manager: '', isMain: false, status: 'active' };

export function BranchSection() {
  const navigate = useNavigate();
  const { data: branches = [], isLoading, error, refetch } = branchHooks.useList();
  const [editing, setEditing] = useState(null); // null | 'new' | branch
  const close = () => setEditing(null);
  const create = branchHooks.useCreate({ onSuccess: close });
  const update = branchHooks.useUpdate({ onSuccess: close });
  const remove = branchHooks.useRemove();
  const table = useTableState(branches, { searchKeys: ['name', 'code'], initialSort: 'code', pageSize: 10 });

  const onDelete = (b) =>
    confirm({
      title: `Delete ${b.name}?`,
      message: 'Stock and sales history for this branch will no longer be accessible from branch filters. This cannot be undone.',
      confirmText: 'Delete branch',
      tone: 'danger',
      onConfirm: () => remove.mutateAsync(b.id),
    });

  return (
    <SettingsCard
      title="Branch settings"
      description="Store locations for this business."
      aside={
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={() => navigate('/app/branches')}>Full branch manager</Button>
          <Button size="sm" icon={Plus} onClick={() => setEditing('new')}>Add branch</Button>
        </div>
      }
    >
      <div className="-mx-5 -my-5">
        <DataTable
          table={table}
          loading={isLoading}
          error={error}
          onRetry={refetch}
          columns={[
            { key: 'name', header: 'Branch', sortable: true, render: (b) => <span className="inline-flex items-center gap-2 font-medium text-slate-900 dark:text-white">{b.name}{b.isMain && <Badge tone="indigo"><Star className="h-3 w-3" /> Main</Badge>}</span> },
            { key: 'code', header: 'Code', sortable: true, render: (b) => <span className="font-mono text-xs">{b.code}</span> },
            { key: 'manager', header: 'Manager', render: (b) => b.manager || '—' },
            { key: 'status', header: 'Status', render: (b) => <StatusBadge status={b.status} /> },
            {
              key: '_actions', header: '', align: 'right',
              render: (b) => (
                <div className="flex justify-end gap-1">
                  <Button size="icon-sm" variant="ghost" icon={Pencil} onClick={() => setEditing(b)} aria-label={`Edit ${b.name}`} />
                  <Button size="icon-sm" variant="ghost" icon={Trash2} className="text-red-600 hover:text-red-700" onClick={() => onDelete(b)} disabled={b.isMain} title={b.isMain ? 'The main branch cannot be deleted' : undefined} aria-label={`Delete ${b.name}`} />
                </div>
              ),
            },
          ]}
        />
      </div>
      <EntityFormModal
        open={!!editing}
        onClose={close}
        title={editing === 'new' ? 'Add branch' : 'Edit branch'}
        schema={branchSchema}
        fields={branchFields}
        defaultValues={editing && editing !== 'new' ? { ...emptyBranch, ...editing } : emptyBranch}
        loading={create.isPending || update.isPending}
        onSubmit={(v) => (editing === 'new' ? create.mutateAsync(v) : update.mutateAsync({ id: editing.id, data: v }))}
      />
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Tax                                                                  */
/* ------------------------------------------------------------------ */
const taxSchema = z.object({ taxName: req('Tax name'), defaultRate: nums(0, 'Rate', 100), pricesIncludeTax: z.boolean() });
export function TaxSection({ settings, money }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'tax', { schema: taxSchema, toForm: (t) => ({ taxName: t.taxName || 'Tax', defaultRate: t.defaultRate ?? 0, pricesIncludeTax: !!t.pricesIncludeTax }) });
  const { register, control, watch, formState: { errors } } = form;
  const [rate, incl, name] = watch(['defaultRate', 'pricesIncludeTax', 'taxName']);
  const r = Number(rate) || 0;
  const price = 100;
  const tax = incl ? price - price / (1 + r / 100) : price * (r / 100);
  return (
    <SettingsCard title="Tax settings" description="Default tax applied to products without their own rate." form={form} onSubmit={onSubmit} saving={saving}>
      <Grid>
        <Input label="Tax name" placeholder="VAT, GST, Sales Tax" required error={errors.taxName} {...register('taxName')} />
        <Input label="Default rate" type="number" step="0.01" min="0" max="100" suffix="%" error={errors.defaultRate} {...register('defaultRate', { valueAsNumber: true })} />
      </Grid>
      <SwitchGroup>
        <SwitchField control={control} name="pricesIncludeTax" label="Selling prices include tax" description="Tax is extracted from the price instead of added on top at checkout." />
      </SwitchGroup>
      <div className="rounded-lg border bg-slate-50 p-4 text-sm dark:bg-slate-800/40">
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Example — item priced {money(price)}</p>
        <div className="grid grid-cols-3 gap-3 tabular-nums">
          <div><span className="block text-xs text-slate-500">Net</span>{money(incl ? price - tax : price)}</div>
          <div><span className="block text-xs text-slate-500">{name || 'Tax'} {r}%</span>{money(tax)}</div>
          <div><span className="block text-xs text-slate-500">Customer pays</span><b>{money(incl ? price : price + tax)}</b></div>
        </div>
      </div>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Invoice                                                              */
/* ------------------------------------------------------------------ */
const invoiceSchema = z.object({
  prefix: z.string().trim().max(10, 'Max 10 characters').regex(/^[A-Za-z0-9\-/_]*$/, 'Letters, numbers, - / _ only'),
  nextNumber: z.number({ error: 'Enter a number' }).int('Whole numbers only').min(1, 'Must be at least 1'),
  footer: opt,
  terms: opt,
  showDueDate: z.boolean(),
});
export function InvoiceSection({ settings }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'invoice', { schema: invoiceSchema, toForm: (i) => ({ prefix: i.prefix || '', nextNumber: i.nextNumber || 1001, footer: i.footer || '', terms: i.terms || '', showDueDate: !!i.showDueDate }) });
  const { register, control, watch, formState: { errors } } = form;
  const [prefix, next] = watch(['prefix', 'nextNumber']);
  return (
    <SettingsCard title="Invoice settings" description="Numbering and text printed on invoices." form={form} onSubmit={onSubmit} saving={saving}>
      <Grid cols={3}>
        <Input label="Invoice prefix" error={errors.prefix} {...register('prefix')} />
        <Input label="Next invoice number" type="number" min="1" error={errors.nextNumber} {...register('nextNumber', { valueAsNumber: true })} />
        <div>
          <span className="label">Next invoice</span>
          <div className="flex h-10 items-center rounded-lg border bg-slate-50 px-3 font-mono text-sm dark:bg-slate-800/50">{`${prefix || ''}${Number.isFinite(next) ? next : ''}`}</div>
        </div>
      </Grid>
      <Textarea label="Invoice footer" rows={2} {...register('footer')} />
      <Textarea label="Terms & conditions" rows={3} hint="Printed at the bottom of A4 invoices" {...register('terms')} />
      <SwitchGroup>
        <SwitchField control={control} name="showDueDate" label="Show due date on credit invoices" />
      </SwitchGroup>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Receipt (with live preview)                                          */
/* ------------------------------------------------------------------ */
const receiptSchema = z.object({ header: opt, footer: opt, showLogo: z.boolean(), showTaxBreakdown: z.boolean(), showCashier: z.boolean(), showBarcode: z.boolean(), paperWidth: z.enum(['58mm', '80mm']) });

export function ReceiptSection({ settings, business }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'receipt', {
    schema: receiptSchema,
    toForm: (r) => ({ header: r.header || '', footer: r.footer || '', showLogo: r.showLogo !== false, showTaxBreakdown: r.showTaxBreakdown !== false, showCashier: r.showCashier !== false, showBarcode: r.showBarcode !== false, paperWidth: r.paperWidth || '80mm' }),
  });
  const { register, control, watch } = form;
  const live = watch();
  const user = useAuthStore((s) => s.user);
  const sample = useMemo(() => sampleSale(settings, business, user), [settings, business, user]);

  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
      <SettingsCard title="Receipt settings" description="Layout of printed POS receipts." form={form} onSubmit={onSubmit} saving={saving}>
        <Input label="Receipt header" placeholder={business?.name} {...register('header')} />
        <Textarea label="Receipt footer" rows={2} {...register('footer')} />
        <Select label="Paper width" options={[{ value: '80mm', label: '80 mm thermal' }, { value: '58mm', label: '58 mm thermal' }]} {...register('paperWidth')} />
        <SwitchGroup>
          <SwitchField control={control} name="showLogo" label="Print business logo" description={business?.logo ? undefined : 'Upload a logo under Business profile'} />
          <SwitchField control={control} name="showCashier" label="Print cashier name" />
          <SwitchField control={control} name="showTaxBreakdown" label="Show tax breakdown by rate" />
          <SwitchField control={control} name="showBarcode" label="Print invoice barcode" description="Lets staff scan the receipt to find the sale for returns" />
        </SwitchGroup>
      </SettingsCard>
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Live preview</p>
        <div className="rounded-xl border bg-slate-100 p-4 dark:bg-slate-800/60">
          <div className="shadow-sm">
            <Receipt sale={sample} business={business} settings={{ ...settings, receipt: live }} />
          </div>
        </div>
      </div>
    </div>
  );
}

function sampleSale(settings, business, user) {
  const rate = settings?.tax?.defaultRate ?? business?.taxRate ?? 0;
  const items = [
    { name: 'Sample product A', price: 24.99, qty: 2, unit: 'pcs', taxRate: rate, serials: [] },
    { name: 'Sample product B', price: 9.5, qty: 1, unit: 'pcs', taxRate: rate, serials: [] },
  ];
  const subtotal = round2(items.reduce((a, i) => a + i.price * i.qty, 0));
  const discountTotal = round2(subtotal * 0.05);
  const taxTotal = round2((subtotal - discountTotal) * (rate / 100));
  const total = round2(subtotal - discountTotal + taxTotal);
  const paid = Math.ceil(total / 10) * 10;
  return {
    invoiceNo: `${settings?.invoice?.prefix || 'INV-'}${settings?.invoice?.nextNumber || 1001}`,
    createdAt: new Date().toISOString(),
    cashierName: user?.name || 'Cashier',
    customerName: 'Walk-in Customer',
    items, subtotal, discountTotal, discountType: 'percent', discountValue: 5, taxTotal,
    taxBreakdown: [{ rate, amount: taxTotal }], total,
    payments: [{ method: 'cash', amount: paid }], change: round2(paid - total), amountDue: 0,
    currency: business?.currency,
  };
}

/* ------------------------------------------------------------------ */
/* Barcode (with live label preview)                                    */
/* ------------------------------------------------------------------ */
const barcodeSchema = z.object({
  format: z.string(),
  width: nums(1, 'Bar width', 4),
  height: nums(20, 'Height', 150),
  displayValue: z.boolean(),
  fontSize: nums(8, 'Font size', 24),
  labelWidthMm: nums(20, 'Label width', 120),
  labelHeightMm: nums(10, 'Label height', 80),
  showName: z.boolean(),
  showPrice: z.boolean(),
  columns: nums(1, 'Columns', 6),
});
const SAMPLE_CODES = { CODE128: 'TZ-SAMPLE-001', EAN13: '2001234567893', UPC: '036000291452', CODE39: 'SAMPLE-39' };

export function BarcodeSection({ settings, money }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'barcode', { schema: barcodeSchema });
  const { register, control, watch, formState: { errors } } = form;
  const v = watch();
  const num = { valueAsNumber: true };
  return (
    <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_380px]">
      <SettingsCard title="Barcode settings" description="Defaults for generated barcodes and printed labels." form={form} onSubmit={onSubmit} saving={saving}>
        <Grid cols={3}>
          <Select label="Symbology" className="sm:col-span-3" options={BARCODE_FORMATS} {...register('format')} />
          <Input label="Bar width" type="number" step="0.5" error={errors.width} {...register('width', num)} />
          <Input label="Bar height (px)" type="number" error={errors.height} {...register('height', num)} />
          <Input label="Font size" type="number" error={errors.fontSize} {...register('fontSize', num)} />
          <Input label="Label width (mm)" type="number" error={errors.labelWidthMm} {...register('labelWidthMm', num)} />
          <Input label="Label height (mm)" type="number" error={errors.labelHeightMm} {...register('labelHeightMm', num)} />
          <Input label="Labels per row" type="number" error={errors.columns} {...register('columns', num)} />
        </Grid>
        <SwitchGroup>
          <SwitchField control={control} name="displayValue" label="Print code text under bars" />
          <SwitchField control={control} name="showName" label="Print product name on label" />
          <SwitchField control={control} name="showPrice" label="Print price on label" />
        </SwitchGroup>
      </SettingsCard>
      <div>
        <p className="mb-2 text-xs font-medium tracking-wide text-slate-500 uppercase">Label preview</p>
        <div className="flex justify-center rounded-xl border bg-slate-100 p-6 dark:bg-slate-800/60">
          <div className="flex flex-col items-center justify-center overflow-hidden rounded border border-dashed border-slate-400 bg-white p-2 text-center text-slate-900" style={{ width: `${Math.min(Number(v.labelWidthMm) || 50, 120) * 3.2}px`, minHeight: `${Math.min(Number(v.labelHeightMm) || 30, 80) * 3.2}px` }}>
            {v.showName && <p className="line-clamp-1 text-[11px] font-semibold">Sample Product Name</p>}
            <BarcodeSvg value={SAMPLE_CODES[v.format] || SAMPLE_CODES.CODE128} format={v.format} width={Number(v.width) || 2} height={Math.min(Number(v.height) || 60, 150)} displayValue={!!v.displayValue} fontSize={Number(v.fontSize) || 14} />
            {v.showPrice && <p className="text-xs font-bold">{money(24.99)}</p>}
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-slate-500">{v.labelWidthMm} × {v.labelHeightMm} mm · {v.columns} per row</p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Notifications                                                        */
/* ------------------------------------------------------------------ */
const notifSchema = z.object({ lowStock: z.boolean(), expiryAlerts: z.boolean(), expiryWarningDays: nums(1, 'Warning days', 365), dailySummary: z.boolean(), emailNotifications: z.boolean(), newSaleSound: z.boolean() });
export function NotificationSection({ settings }) {
  const { form, onSubmit, saving } = useSettingsSection(settings, 'notifications', { schema: notifSchema });
  const { register, control, watch, formState: { errors } } = form;
  return (
    <SettingsCard title="Notification settings" description="Choose which alerts appear in the notification centre." form={form} onSubmit={onSubmit} saving={saving}>
      <SwitchGroup>
        <SwitchField control={control} name="lowStock" label="Low-stock alerts" description="When a product falls to or below its minimum stock" />
        <SwitchField control={control} name="expiryAlerts" label="Expiry alerts" description="Batches nearing or past their expiry date" />
        <SwitchField control={control} name="dailySummary" label="Daily sales summary" />
        <SwitchField control={control} name="emailNotifications" label="Email notifications" description="Also send alerts to the business email (requires backend)" />
        <SwitchField control={control} name="newSaleSound" label="Play sound on completed sale" />
      </SwitchGroup>
      <Input label="Expiry warning (days before)" type="number" min="1" className="sm:max-w-xs" disabled={!watch('expiryAlerts')} error={errors.expiryWarningDays} {...register('expiryWarningDays', { valueAsNumber: true })} />
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* User                                                                 */
/* ------------------------------------------------------------------ */
export function UserSection({ branchName }) {
  const user = useAuthStore((s) => s.user);
  return (
    <SettingsCard title="User settings" description="Your own account. Staff accounts are managed under Employees.">
      <div className="flex items-center gap-4">
        <Avatar name={user?.name} src={user?.avatar} size="lg" />
        <div className="min-w-0">
          <p className="font-semibold text-slate-900 dark:text-white">{user?.name}</p>
          <p className="truncate text-sm text-slate-500">{user?.email}</p>
          <Badge tone="indigo" className="mt-1">{ROLE_LABELS[user?.role] || user?.role}</Badge>
        </div>
      </div>
      <InfoList items={[{ label: 'Phone', value: user?.phone || '—' }, { label: 'Branch', value: branchName || 'All branches' }, { label: 'Last login', value: user?.lastLoginAt ? formatDateTime(user.lastLoginAt) : '—' }, { label: 'Status', value: <StatusBadge status={user?.status || 'active'} /> }]} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Link to="/app/profile" className="flex items-center gap-3 rounded-lg border p-4 transition hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/5">
          <UserRound className="h-5 w-5 text-brand-600" />
          <span><span className="block text-sm font-medium text-slate-900 dark:text-white">Edit profile</span><span className="text-xs text-slate-500">Name, phone and photo</span></span>
        </Link>
        <Link to="/app/profile?tab=password" className="flex items-center gap-3 rounded-lg border p-4 transition hover:border-brand-300 hover:bg-brand-50/40 dark:hover:bg-brand-500/5">
          <KeyRound className="h-5 w-5 text-brand-600" />
          <span><span className="block text-sm font-medium text-slate-900 dark:text-white">Change password</span><span className="text-xs text-slate-500">Update your sign-in password</span></span>
        </Link>
      </div>
    </SettingsCard>
  );
}

/* ------------------------------------------------------------------ */
/* Theme (applies instantly, stored per device)                         */
/* ------------------------------------------------------------------ */
const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
];
export function ThemeSection() {
  const { theme, setTheme, compactTables, setCompactTables, sidebarCollapsed, toggleSidebar } = useUiStore();
  return (
    <SettingsCard title="Theme settings" description="Appearance preferences are saved on this device and apply immediately.">
      <div>
        <span className="label">Colour mode</span>
        <div className="grid gap-3 sm:grid-cols-3">
          {THEMES.map((t) => (
            <button
              key={t.value}
              type="button"
              onClick={() => setTheme(t.value)}
              aria-pressed={theme === t.value}
              className={cn('overflow-hidden rounded-xl border-2 text-left transition', theme === t.value ? 'border-brand-600 ring-3 ring-brand-500/15' : 'border-slate-200 hover:border-slate-300 dark:border-slate-700')}
            >
              <ThemeThumb mode={t.value} />
              <span className="flex items-center gap-2 px-3 py-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                <t.icon className="h-4 w-4" /> {t.label}
              </span>
            </button>
          ))}
        </div>
      </div>
      <SwitchGroup>
        <Switch label="Compact tables" description="Reduce row height to fit more records on screen" checked={compactTables} onChange={setCompactTables} />
        <Switch label="Collapsed sidebar" description="Show icons only in the navigation sidebar" checked={sidebarCollapsed} onChange={toggleSidebar} />
      </SwitchGroup>
    </SettingsCard>
  );
}

function ThemeThumb({ mode }) {
  const pane = (dark) => (
    <div className={cn('flex h-full flex-1', dark ? 'bg-slate-950' : 'bg-slate-100')}>
      <div className="w-1/4 bg-slate-900" />
      <div className="flex-1 space-y-1.5 p-2">
        <div className={cn('h-2 w-2/3 rounded', dark ? 'bg-slate-700' : 'bg-slate-300')} />
        <div className={cn('h-6 rounded', dark ? 'bg-slate-800' : 'bg-white')} />
        <div className={cn('h-6 rounded', dark ? 'bg-slate-800' : 'bg-white')} />
      </div>
    </div>
  );
  return <div className="flex h-24 border-b dark:border-slate-700">{mode === 'system' ? <>{pane(false)}{pane(true)}</> : pane(mode === 'dark')}</div>;
}

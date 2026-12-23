import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { ArrowLeft, Save, ShoppingBasket, Smartphone, Refrigerator, Store } from 'lucide-react';
import { businessHooks, planHooks } from '@/hooks/useData';
import { Card, CardHeader, PageHeader, PageSkeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Input, Select, ImageUpload } from '@/components/forms/fields';
import { BUSINESS_TYPES } from '@/utils/constants';
import { CURRENCIES, cn } from '@/utils/helpers';
import { req, opt, email, optEmail, phone } from '@/utils/validation';

const TYPE_ICON = { electronics: Smartphone, grocery: ShoppingBasket, appliances: Refrigerator, general: Store };
const TYPE_HINT = { electronics: 'Serial numbers, IMEI & warranty', grocery: 'Batches, expiry, weighted items', appliances: 'Serials, delivery & installation', general: 'Standard retail & variations' };

const address = z.object({ street: req('Street'), city: req('City'), state: opt, country: req('Country'), zip: opt });
const base = {
  name: req('Business name'), type: z.enum(['electronics', 'grocery', 'appliances', 'general']), email, phone, website: opt, logo: opt,
  taxNumber: opt, taxName: req('Tax name'), taxRate: z.number({ error: 'Enter a rate' }).min(0).max(100), currency: req('Currency'), planId: req('Plan'), address,
};
const createSchema = z.object({ ...base, owner: z.object({ name: req('Owner name'), email, phone: opt, password: z.string().min(6, 'At least 6 characters') }) });
const editSchema = z.object({ ...base, ownerName: opt, ownerEmail: optEmail });

const EMPTY = {
  name: '', type: 'general', email: '', phone: '', website: '', logo: '', taxNumber: '', taxName: 'VAT', taxRate: 0, currency: 'USD', planId: 'plan_starter',
  address: { street: '', city: '', state: '', country: '', zip: '' }, owner: { name: '', email: '', phone: '', password: '' },
};

export default function BusinessFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const { data: biz, isLoading } = businessHooks.useGet(id);
  const { data: plans = [] } = planHooks.useList();
  const create = businessHooks.useCreate({ onSuccess: (b) => navigate(`/admin/businesses/${b.id}`) });
  const update = businessHooks.useUpdate({ onSuccess: () => navigate(`/admin/businesses/${id}`) });
  const { register, handleSubmit, control, reset, setError, formState: { errors } } = useForm({ resolver: zodResolver(isEdit ? editSchema : createSchema), defaultValues: EMPTY });

  useEffect(() => {
    if (biz) reset({ ...EMPTY, ...biz, address: { ...EMPTY.address, ...biz.address } });
  }, [biz, reset]);

  if (isEdit && isLoading) return <PageSkeleton />;
  const e = errors;
  const onSubmit = handleSubmit(async (v) => {
    try {
      if (isEdit) {
        const { branches, users, stats, ...data } = v;
        await update.mutateAsync({ id, data });
      } else await create.mutateAsync(v);
    } catch (err) {
      Object.entries(err?.fieldErrors || {}).forEach(([k, m]) => setError(k, { message: m }));
    }
  });

  return (
    <form onSubmit={onSubmit} className="mx-auto max-w-5xl space-y-6">
      <PageHeader
        breadcrumb={<Link to="/admin/businesses" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Businesses</Link>}
        title={isEdit ? `Edit ${biz?.name}` : 'Register business'}
        description={isEdit ? 'Update company profile, tax and subscription.' : 'Creates the business, its main branch, an owner account and default settings.'}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>Cancel</Button>
            <Button type="submit" icon={Save} loading={create.isPending || update.isPending}>{isEdit ? 'Save changes' : 'Register business'}</Button>
          </>
        }
      />

      <Card>
        <CardHeader title="Business type" subtitle="Controls which inventory features are enabled (serials, batches, delivery…)." />
        <Controller
          name="type"
          control={control}
          render={({ field }) => (
            <div className="grid gap-3 p-5 sm:grid-cols-2 lg:grid-cols-4">
              {BUSINESS_TYPES.map((t) => {
                const Icon = TYPE_ICON[t.value];
                const on = field.value === t.value;
                return (
                  <button key={t.value} type="button" onClick={() => field.onChange(t.value)} className={cn('rounded-xl border p-4 text-left transition', on ? 'border-brand-600 bg-brand-50 ring-2 ring-brand-600/20 dark:bg-brand-500/10' : 'hover:border-slate-300 dark:hover:border-slate-700')}>
                    <Icon className={cn('h-6 w-6', on ? 'text-brand-600' : 'text-slate-400')} />
                    <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">{t.label}</p>
                    <p className="mt-0.5 text-xs text-slate-500">{TYPE_HINT[t.value]}</p>
                  </button>
                );
              })}
            </div>
          )}
        />
      </Card>

      <Card>
        <CardHeader title="Company profile" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Controller name="logo" control={control} render={({ field }) => <ImageUpload label="Business logo" value={field.value} onChange={field.onChange} className="sm:col-span-2" />} />
          <Input label="Business name" required error={e.name} {...register('name')} />
          <Input label="Website" placeholder="example.com" error={e.website} {...register('website')} />
          <Input label="Email" type="email" required error={e.email} {...register('email')} />
          <Input label="Phone" required error={e.phone} {...register('phone')} />
        </div>
      </Card>

      <Card>
        <CardHeader title="Address" />
        <div className="grid gap-4 p-5 sm:grid-cols-2">
          <Input label="Street address" required className="sm:col-span-2" error={e.address?.street} {...register('address.street')} />
          <Input label="City" required error={e.address?.city} {...register('address.city')} />
          <Input label="State / province" error={e.address?.state} {...register('address.state')} />
          <Input label="Country" required error={e.address?.country} {...register('address.country')} />
          <Input label="Postal code" error={e.address?.zip} {...register('address.zip')} />
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Tax & currency" />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Tax registration no." error={e.taxNumber} {...register('taxNumber')} />
            <Input label="Tax name" required placeholder="VAT / GST / Sales Tax" error={e.taxName} {...register('taxName')} />
            <Input label="Default tax rate" type="number" step="0.01" suffix="%" required error={e.taxRate} {...register('taxRate', { valueAsNumber: true })} />
            <Select label="Currency" required options={Object.keys(CURRENCIES).map((c) => ({ value: c, label: `${c} (${CURRENCIES[c].symbol})` }))} error={e.currency} {...register('currency')} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Subscription" />
          <div className="p-5">
            <Select label="Plan" required options={plans.map((p) => ({ value: p.id, label: `${p.name} — $${p.price}/mo · ${p.maxBranches} branches · ${p.maxUsers} users` }))} error={e.planId} {...register('planId')} />
            {!isEdit && <p className="mt-2 text-xs text-slate-500">New businesses start on a 30-day trial.</p>}
          </div>
        </Card>
      </div>

      {!isEdit && (
        <Card>
          <CardHeader title="Owner account" subtitle="The business owner signs in with these credentials." />
          <div className="grid gap-4 p-5 sm:grid-cols-2">
            <Input label="Owner name" required error={e.owner?.name} {...register('owner.name')} />
            <Input label="Owner email" type="email" required error={e.owner?.email || e['owner.email']} {...register('owner.email')} />
            <Input label="Owner phone" error={e.owner?.phone} {...register('owner.phone')} />
            <Input label="Temporary password" type="password" required error={e.owner?.password} {...register('owner.password')} />
          </div>
        </Card>
      )}
    </form>
  );
}

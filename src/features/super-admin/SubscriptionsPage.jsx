import { useState } from 'react';
import { z } from 'zod';
import { Check, Pencil, Plus, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { businessHooks, planHooks } from '@/hooks/useData';
import { Card, CardHeader, PageHeader, Badge, StatusBadge, Skeleton } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { SearchInput } from '@/components/common/ui';
import { Select } from '@/components/forms/fields';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { useTableState } from '@/hooks/useTableState';
import { formatDate, formatMoney } from '@/utils/helpers';

const schema = z.object({
  name: z.string().trim().min(2, 'Name is required'),
  price: z.number({ error: 'Enter a price' }).min(0),
  maxBranches: z.number({ error: 'Required' }).int().min(1),
  maxUsers: z.number({ error: 'Required' }).int().min(1),
  maxProducts: z.number({ error: 'Required' }).int().min(1),
  featuresText: z.string().optional(),
  status: z.enum(['active', 'inactive']),
});

const fields = [
  { name: 'name', label: 'Plan name', required: true },
  { name: 'price', label: 'Monthly price (USD)', type: 'number', required: true },
  { name: 'maxBranches', label: 'Max branches', type: 'number', required: true },
  { name: 'maxUsers', label: 'Max users', type: 'number', required: true },
  { name: 'maxProducts', label: 'Max products', type: 'number', required: true },
  { name: 'status', label: 'Status', type: 'select', options: [{ value: 'active', label: 'Active' }, { value: 'inactive', label: 'Inactive' }] },
  { name: 'featuresText', label: 'Features (one per line)', type: 'textarea' },
];

export default function SubscriptionsPage() {
  const navigate = useNavigate();
  const { data: plans = [], isLoading } = planHooks.useList();
  const { data: businesses = [], isLoading: bLoading } = businessHooks.useList();
  const create = planHooks.useCreate();
  const update = planHooks.useUpdate();
  const remove = planHooks.useRemove();
  const [editing, setEditing] = useState(null);

  const planMap = Object.fromEntries(plans.map((p) => [p.id, p]));
  const table = useTableState(businesses, { searchKeys: ['name', 'ownerName'], initialSort: 'renewsAt' });

  const onSubmit = async ({ featuresText, ...v }) => {
    const data = { ...v, interval: 'month', features: (featuresText || '').split('\n').map((s) => s.trim()).filter(Boolean) };
    if (editing?.id) await update.mutateAsync({ id: editing.id, data });
    else await create.mutateAsync(data);
    setEditing(null);
  };

  const onDelete = (plan) => {
    const used = businesses.filter((b) => b.planId === plan.id).length;
    if (used) return confirm({ title: 'Plan in use', message: `${used} business(es) are on ${plan.name}. Move them to another plan first.`, confirmText: 'OK', tone: 'info' });
    confirm({ title: `Delete ${plan.name}?`, message: 'This plan will no longer be available.', confirmText: 'Delete', onConfirm: () => remove.mutateAsync(plan.id) });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Subscriptions" description="Subscription plans and the plan each business is on." actions={<Button icon={Plus} onClick={() => setEditing({})}>New plan</Button>} />

      <div className="grid gap-4 md:grid-cols-3">
        {isLoading
          ? Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-72" />)
          : plans.map((p) => {
              const count = businesses.filter((b) => b.planId === p.id).length;
              return (
                <Card key={p.id} className="flex flex-col p-5">
                  <div className="flex items-start justify-between">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-white">{p.name}</h3>
                      <p className="mt-1 text-2xl font-semibold text-slate-900 dark:text-white">
                        {formatMoney(p.price)}<span className="text-sm font-normal text-slate-500"> / month</span>
                      </p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-600 dark:text-slate-300">
                    {(p.features || []).map((f) => (
                      <li key={f} className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" />{f}</li>
                    ))}
                  </ul>
                  <div className="mt-5 flex items-center justify-between border-t pt-4">
                    <Badge tone="indigo">{count} business{count === 1 ? '' : 'es'}</Badge>
                    <div className="flex gap-1">
                      <Button size="icon-sm" variant="ghost" icon={Pencil} aria-label="Edit plan" onClick={() => setEditing(p)} />
                      <Button size="icon-sm" variant="ghost" icon={Trash2} aria-label="Delete plan" onClick={() => onDelete(p)} />
                    </div>
                  </div>
                </Card>
              );
            })}
      </div>

      <Card>
        <CardHeader title="Subscription overview" subtitle="Plan, billing status and renewal date per business" />
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search business or owner…" className="lg:w-72" />
          <Select className="lg:w-44" value={table.filters.planId || 'all'} onChange={(e) => table.setFilter('planId', e.target.value)} options={[{ value: 'all', label: 'All plans' }, ...plans.map((p) => ({ value: p.id, label: p.name }))]} />
          <Select className="lg:w-44" value={table.filters.subscriptionStatus || 'all'} onChange={(e) => table.setFilter('subscriptionStatus', e.target.value)} options={[{ value: 'all', label: 'All statuses' }, { value: 'active', label: 'Active' }, { value: 'trial', label: 'Trial' }, { value: 'expired', label: 'Expired' }]} />
        </TableToolbar>
        <DataTable
          table={table}
          loading={bLoading}
          onRowClick={(r) => navigate(`/admin/businesses/${r.id}`)}
          columns={[
            { key: 'name', header: 'Business', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
            { key: 'planId', header: 'Plan', render: (r) => planMap[r.planId]?.name || '—' },
            { key: 'price', header: 'Price', render: (r) => formatMoney(planMap[r.planId]?.price) },
            { key: 'subscriptionStatus', header: 'Billing', render: (r) => <StatusBadge status={r.subscriptionStatus} /> },
            { key: 'renewsAt', header: 'Renews / expires', sortable: true, render: (r) => formatDate(r.renewsAt) },
            { key: 'status', header: 'Account', render: (r) => <StatusBadge status={r.status} /> },
          ]}
        />
      </Card>

      <EntityFormModal
        open={!!editing}
        onClose={() => setEditing(null)}
        title={editing?.id ? 'Edit plan' : 'New subscription plan'}
        schema={schema}
        fields={fields}
        loading={create.isPending || update.isPending}
        defaultValues={{ name: editing?.name || '', price: editing?.price ?? 0, maxBranches: editing?.maxBranches ?? 1, maxUsers: editing?.maxUsers ?? 5, maxProducts: editing?.maxProducts ?? 500, status: editing?.status || 'active', featuresText: (editing?.features || []).join('\n') }}
        onSubmit={onSubmit}
      />
    </div>
  );
}

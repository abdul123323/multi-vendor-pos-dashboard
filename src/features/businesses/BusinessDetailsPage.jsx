import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { ArrowLeft, Pencil, Plus, Power, Store, Users, Package, Receipt, DollarSign, Trash2, Star } from 'lucide-react';
import { businessHooks, planHooks, useSetBusinessStatus, useSaveBusinessBranch, useRemoveBusinessBranch } from '@/hooks/useData';
import { Avatar, Badge, Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatCard, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable } from '@/components/tables/DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { BUSINESS_TYPE_LABEL, ROLE_LABELS } from '@/utils/constants';
import { formatDate, formatMoney, formatNumber } from '@/utils/helpers';
import { req, opt, optPhone, status, STATUS_OPTIONS } from '@/utils/validation';

const branchSchema = z.object({ id: z.string().optional(), name: req('Name'), code: req('Code'), address: req('Address'), phone: optPhone, manager: opt, status });
const branchFields = [
  { name: 'name', label: 'Branch name', required: true },
  { name: 'code', label: 'Code', required: true },
  { name: 'address', label: 'Address', required: true, full: true },
  { name: 'phone', label: 'Phone' },
  { name: 'manager', label: 'Manager' },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
];

export default function BusinessDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { data: b, isLoading, error, refetch } = businessHooks.useGet(id);
  const { data: plans = [] } = planHooks.useList();
  const setStatus = useSetBusinessStatus();
  const [tab, setTab] = useState('overview');
  const [branch, setBranch] = useState(null);
  const saveBranch = useSaveBusinessBranch({ onSuccess: () => { setBranch(null); refetch(); } });
  const removeBranch = useRemoveBusinessBranch();

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const plan = plans.find((p) => p.id === b.planId);
  const money = (v) => formatMoney(v, b.currency);
  const a = b.address || {};

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/admin/businesses" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Businesses</Link>}
        title={
          <span className="flex items-center gap-3">
            <Avatar name={b.name} src={b.logo} className="rounded-lg" />
            {b.name}
            <StatusBadge status={b.status} />
          </span>
        }
        description={`${BUSINESS_TYPE_LABEL[b.type]} · registered ${formatDate(b.createdAt)}`}
        actions={
          <>
            <Button
              variant={b.status === 'active' ? 'secondary' : 'success'}
              icon={Power}
              onClick={() =>
                confirm({
                  title: b.status === 'active' ? 'Deactivate business?' : 'Activate business?',
                  message: b.status === 'active' ? 'Users of this business will be blocked from signing in.' : 'Users will regain access.',
                  tone: b.status === 'active' ? 'danger' : 'info',
                  confirmText: b.status === 'active' ? 'Deactivate' : 'Activate',
                  onConfirm: () => setStatus.mutateAsync({ id, status: b.status === 'active' ? 'inactive' : 'active' }),
                })
              }
            >
              {b.status === 'active' ? 'Deactivate' : 'Activate'}
            </Button>
            <Button icon={Pencil} onClick={() => navigate(`/admin/businesses/${id}/edit`)}>Edit</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <StatCard label="Branches" value={b.branches.length} icon={Store} />
        <StatCard label="Users" value={b.users.length} icon={Users} tone="blue" />
        <StatCard label="Products" value={formatNumber(b.stats.products)} icon={Package} tone="amber" />
        <StatCard label="Sales" value={formatNumber(b.stats.sales)} icon={Receipt} tone="green" />
        <StatCard label="Lifetime revenue" value={money(b.stats.revenue)} icon={DollarSign} tone="slate" />
      </div>
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'overview', label: 'Overview' }, { value: 'branches', label: 'Branches', count: b.branches.length }, { value: 'users', label: 'Users', count: b.users.length }]} />

      {tab === 'overview' && (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardHeader title="Business information" />
            <div className="p-5">
              <InfoList
                items={[
                  { label: 'Owner', value: b.ownerName }, { label: 'Email', value: b.email }, { label: 'Phone', value: b.phone }, { label: 'Website', value: b.website || '—' },
                  { label: 'Address', value: [a.street, a.city, a.state, a.zip, a.country].filter(Boolean).join(', ') },
                  { label: 'Tax number', value: b.taxNumber || '—' }, { label: 'Tax', value: `${b.taxName} ${b.taxRate}%` }, { label: 'Currency', value: b.currency },
                ]}
              />
            </div>
          </Card>
          <Card>
            <CardHeader title="Subscription" />
            <div className="space-y-4 p-5">
              <div className="flex items-center justify-between">
                <span className="text-lg font-semibold text-slate-900 dark:text-white">{plan?.name || '—'}</span>
                <StatusBadge status={b.subscriptionStatus} />
              </div>
              <p className="text-2xl font-semibold">${plan?.price ?? 0}<span className="text-sm font-normal text-slate-500">/month</span></p>
              <InfoList cols={1} items={[{ label: 'Renews / expires', value: formatDate(b.renewsAt) }, { label: 'Branch usage', value: `${b.branches.length} / ${plan?.maxBranches ?? '—'}` }, { label: 'User usage', value: `${b.users.length} / ${plan?.maxUsers ?? '—'}` }]} />
            </div>
          </Card>
        </div>
      )}

      {tab === 'branches' && (
        <Card className="overflow-hidden">
          <CardHeader title="Branches" subtitle="Manage store locations for this business." action={<Button size="sm" icon={Plus} onClick={() => setBranch({ name: '', code: '', address: '', phone: '', manager: '', status: 'active' })}>Add branch</Button>} />
          <DataTable
            rows={b.branches}
            columns={[
              { key: 'name', header: 'Branch', render: (r) => <span className="flex items-center gap-2 font-medium">{r.name}{r.isMain && <Badge tone="indigo"><Star className="h-3 w-3" /> Main</Badge>}</span> },
              { key: 'code', header: 'Code' },
              { key: 'address', header: 'Address' },
              { key: 'manager', header: 'Manager' },
              { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
              {
                key: '_a',
                header: '',
                render: (r) => (
                  <RowActions
                    items={[
                      { label: 'Edit', icon: Pencil, onClick: () => setBranch(r) },
                      { label: 'Delete', icon: Trash2, danger: true, hidden: r.isMain, onClick: () => confirm({ title: `Delete ${r.name}?`, confirmText: 'Delete', onConfirm: async () => { await removeBranch.mutateAsync(r.id); refetch(); } }) },
                    ]}
                  />
                ),
              },
            ]}
          />
        </Card>
      )}

      {tab === 'users' && (
        <Card className="overflow-hidden">
          <CardHeader title="Users" subtitle="Staff accounts are managed by the business owner." />
          <DataTable
            rows={b.users}
            columns={[
              { key: 'name', header: 'Name', render: (u) => <span className="flex items-center gap-2"><Avatar name={u.name} size="sm" />{u.name}</span> },
              { key: 'email', header: 'Email' },
              { key: 'role', header: 'Role', render: (u) => <Badge tone="indigo">{ROLE_LABELS[u.role]}</Badge> },
              { key: 'branchId', header: 'Branch', render: (u) => b.branches.find((x) => x.id === u.branchId)?.name || 'All branches' },
              { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
            ]}
          />
        </Card>
      )}

      <EntityFormModal
        open={!!branch}
        onClose={() => setBranch(null)}
        title={branch?.id ? 'Edit branch' : 'Add branch'}
        schema={branchSchema}
        fields={branchFields}
        defaultValues={branch || {}}
        onSubmit={(v) => saveBranch.mutateAsync({ businessId: id, data: v })}
        loading={saveBranch.isPending}
      />
    </div>
  );
}

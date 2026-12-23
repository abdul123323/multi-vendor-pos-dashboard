import { useNavigate } from 'react-router-dom';
import { Building2, Download, Eye, Pencil, Plus, Power, Trash2 } from 'lucide-react';
import { businessHooks, planHooks, useSetBusinessStatus } from '@/hooks/useData';
import { Avatar, Card, PageHeader, SearchInput, StatusBadge, Badge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar, BulkBar } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { useTableState } from '@/hooks/useTableState';
import { BUSINESS_TYPES, BUSINESS_TYPE_LABEL } from '@/utils/constants';
import { exportToCsv, formatDate } from '@/utils/helpers';

export default function BusinessListPage() {
  const navigate = useNavigate();
  const { data = [], isLoading, error, refetch } = businessHooks.useList();
  const { data: plans = [] } = planHooks.useList();
  const planMap = Object.fromEntries(plans.map((p) => [p.id, p.name]));
  const table = useTableState(data, { searchKeys: ['name', 'ownerName', 'email', 'address.city'], initialSort: 'createdAt', initialDir: 'desc' });
  const setStatus = useSetBusinessStatus();
  const remove = businessHooks.useRemove();

  const toggle = (b) => {
    const next = b.status === 'active' ? 'inactive' : 'active';
    confirm({
      title: `${next === 'active' ? 'Activate' : 'Deactivate'} ${b.name}?`,
      message: next === 'inactive' ? 'Users of this business will not be able to sign in until it is re-activated.' : 'Users will regain access immediately.',
      tone: next === 'inactive' ? 'danger' : 'info',
      confirmText: next === 'active' ? 'Activate' : 'Deactivate',
      onConfirm: () => setStatus.mutateAsync({ id: b.id, status: next }),
    });
  };
  const del = (b) =>
    confirm({
      title: `Delete ${b.name}?`,
      message: 'All branches, users, products, sales and other data of this business will be permanently removed.',
      confirmText: 'Delete business',
      onConfirm: () => remove.mutateAsync(b.id),
    });

  const columns = [
    {
      key: 'name',
      header: 'Business',
      sortable: true,
      render: (b) => (
        <div className="flex items-center gap-3">
          <Avatar name={b.name} src={b.logo} size="sm" className="rounded-lg" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-white">{b.name}</p>
            <p className="truncate text-xs text-slate-500">{b.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'type', header: 'Type', sortable: true, render: (b) => BUSINESS_TYPE_LABEL[b.type] },
    { key: 'ownerName', header: 'Owner', sortable: true },
    { key: 'branchCount', header: 'Branches', align: 'right', sortable: true },
    { key: 'userCount', header: 'Users', align: 'right', sortable: true },
    { key: 'planId', header: 'Plan', render: (b) => <Badge tone="indigo">{planMap[b.planId] || '—'}</Badge> },
    { key: 'subscriptionStatus', header: 'Subscription', render: (b) => <StatusBadge status={b.subscriptionStatus} /> },
    { key: 'status', header: 'Status', sortable: true, render: (b) => <StatusBadge status={b.status} /> },
    { key: 'createdAt', header: 'Registered', sortable: true, render: (b) => formatDate(b.createdAt) },
    {
      key: '_a',
      header: '',
      render: (b) => (
        <RowActions
          items={[
            { label: 'View details', icon: Eye, onClick: () => navigate(`/admin/businesses/${b.id}`) },
            { label: 'Edit', icon: Pencil, onClick: () => navigate(`/admin/businesses/${b.id}/edit`) },
            { label: b.status === 'active' ? 'Deactivate' : 'Activate', icon: Power, onClick: () => toggle(b) },
            { divider: true },
            { label: 'Delete', icon: Trash2, danger: true, onClick: () => del(b) },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Businesses"
        description="Every tenant registered on the platform."
        actions={
          <>
            <Button
              variant="secondary"
              icon={Download}
              onClick={() =>
                exportToCsv('businesses', table.all, [
                  { label: 'Name', key: 'name' }, { label: 'Type', value: (b) => BUSINESS_TYPE_LABEL[b.type] }, { label: 'Owner', key: 'ownerName' }, { label: 'Email', key: 'email' },
                  { label: 'Branches', key: 'branchCount' }, { label: 'Users', key: 'userCount' }, { label: 'Plan', value: (b) => planMap[b.planId] }, { label: 'Status', key: 'status' }, { label: 'Registered', value: (b) => formatDate(b.createdAt) },
                ])
              }
            >
              Export
            </Button>
            <Button icon={Plus} onClick={() => navigate('/admin/businesses/new')}>Register business</Button>
          </>
        }
      />
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search name, owner, city…" className="w-full lg:max-w-xs" />
          <select value={table.filters.type || 'all'} onChange={(e) => table.setFilter('type', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Type">
            <option value="all">All types</option>
            {BUSINESS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
          </select>
          <select value={table.filters.status || 'all'} onChange={(e) => table.setFilter('status', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={table.filters.planId || 'all'} onChange={(e) => table.setFilter('planId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Plan">
            <option value="all">All plans</option>
            {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
        </TableToolbar>
        <BulkBar count={table.selected.length} onClear={table.clearSelection}>
          <Button size="xs" variant="secondary" icon={Power} onClick={async () => { for (const id of table.selected) await setStatus.mutateAsync({ id, status: 'active' }); table.clearSelection(); }}>Activate</Button>
          <Button size="xs" variant="secondary" icon={Power} onClick={async () => { for (const id of table.selected) await setStatus.mutateAsync({ id, status: 'inactive' }); table.clearSelection(); }}>Deactivate</Button>
        </BulkBar>
        <DataTable columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} selectable onRowClick={(b) => navigate(`/admin/businesses/${b.id}`)} empty={<EmptyBiz onAdd={() => navigate('/admin/businesses/new')} />} />
      </Card>
    </div>
  );
}

function EmptyBiz({ onAdd }) {
  return (
    <div className="flex flex-col items-center py-14 text-center">
      <Building2 className="h-10 w-10 text-slate-300" />
      <p className="mt-3 text-sm font-semibold">No businesses match</p>
      <Button size="sm" className="mt-4" icon={Plus} onClick={onAdd}>Register business</Button>
    </div>
  );
}

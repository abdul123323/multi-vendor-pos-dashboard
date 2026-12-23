import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Ban, ClipboardList, Download, Eye, PackageCheck, Pencil, Plus, Trash2, Truck, Wallet, AlertCircle } from 'lucide-react';
import { Card, PageHeader, SearchInput, StatCard, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange, inDateRange } from '@/components/common/DateRangeFilter';
import { RowActions } from '@/components/common/RowActions';
import { confirm } from '@/components/modals/ConfirmDialog';
import { usePurchases, useRemovePurchase, useSetPurchaseStatus } from '@/hooks/useData';
import { useLookups, useMoney, useSupplierOptions } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { usePermission } from '@/store/authStore';
import { exportToCsv, formatDate, sum } from '@/utils/helpers';

export const PURCHASE_STATUSES = [
  { value: 'draft', label: 'Draft' },
  { value: 'ordered', label: 'Ordered' },
  { value: 'partial', label: 'Partially received' },
  { value: 'received', label: 'Received' },
  { value: 'cancelled', label: 'Cancelled' },
];
const PAY_STATUSES = [
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'unpaid', label: 'Unpaid' },
];

const Filter = ({ label, value, onChange, options }) => (
  <select value={value || 'all'} onChange={(e) => onChange(e.target.value)} className="input h-10 w-full lg:w-44" aria-label={label}>
    <option value="all">All {label.toLowerCase()}</option>
    {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
);

export default function PurchaseListPage() {
  const navigate = useNavigate();
  const money = useMoney();
  const canManage = usePermission('purchases.manage');
  const { data: purchases = [], isLoading, error, refetch } = usePurchases();
  const supplierOptions = useSupplierOptions();
  const { branchMap } = useLookups();
  const remove = useRemovePurchase();
  const setStatus = useSetPurchaseStatus();
  const [range, setRange] = useState(defaultRange('90d'));

  const inRange = useMemo(() => purchases.filter((p) => range.preset === 'all' || inDateRange(p.createdAt, range)), [purchases, range]);
  const table = useTableState(inRange, { searchKeys: ['poNumber', 'supplierName', 'note'], initialSort: 'createdAt', initialDir: 'desc' });
  const active = inRange.filter((p) => p.status !== 'cancelled');
  const totalValue = sum(active, (p) => p.total);
  const due = sum(active.filter((p) => p.status !== 'draft'), (p) => p.total - p.paidAmount);
  const pending = inRange.filter((p) => ['ordered', 'partial'].includes(p.status)).length;

  const onDelete = async (p) => {
    const ok = await confirm({ title: `Delete ${p.poNumber}?`, message: 'This purchase order will be permanently removed.', confirmText: 'Delete', tone: 'danger' });
    if (ok) remove.mutate(p.id);
  };
  const onCancel = async (p) => {
    const ok = await confirm({ title: `Cancel ${p.poNumber}?`, message: 'The supplier balance will be reversed. This cannot be undone.', confirmText: 'Cancel order', tone: 'danger' });
    if (ok) setStatus.mutate({ id: p.id, status: 'cancelled' });
  };

  const columns = [
    { key: 'poNumber', header: 'PO #', sortable: true, render: (p) => <span className="font-medium text-brand-600 dark:text-brand-200">{p.poNumber}</span> },
    { key: 'createdAt', header: 'Date', sortable: true, render: (p) => formatDate(p.createdAt) },
    { key: 'supplierName', header: 'Supplier', sortable: true, render: (p) => <span className="text-slate-900 dark:text-white">{p.supplierName}</span> },
    { key: 'branchId', header: 'Branch', render: (p) => branchMap[p.branchId]?.name || '—' },
    { key: 'items', header: 'Items', align: 'right', render: (p) => p.items.length },
    { key: 'expectedDate', header: 'Expected', render: (p) => (p.expectedDate ? formatDate(p.expectedDate) : '—') },
    { key: 'total', header: 'Total', sortable: true, align: 'right', render: (p) => <span className="font-medium tabular-nums">{money(p.total)}</span> },
    { key: 'paymentStatus', header: 'Payment', render: (p) => <StatusBadge status={p.paymentStatus} /> },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} label={PURCHASE_STATUSES.find((s) => s.value === p.status)?.label} /> },
    {
      key: 'actions', header: '', align: 'right',
      render: (p) => (
        <RowActions items={[
          { label: 'View details', icon: Eye, onClick: () => navigate(`/app/purchases/${p.id}`) },
          { label: 'Edit draft', icon: Pencil, onClick: () => navigate(`/app/purchases/${p.id}/edit`), hidden: !canManage || p.status !== 'draft' },
          { label: 'Receive stock', icon: PackageCheck, onClick: () => navigate(`/app/purchases/${p.id}?receive=1`), hidden: !canManage || !['ordered', 'partial'].includes(p.status) },
          { label: 'Cancel order', icon: Ban, onClick: () => onCancel(p), hidden: !canManage || !['draft', 'ordered'].includes(p.status) || p.items.some((i) => i.receivedQty > 0) },
          { label: 'Delete', icon: Trash2, danger: true, onClick: () => onDelete(p), hidden: !canManage || !['draft', 'cancelled'].includes(p.status) },
        ]} />
      ),
    },
  ];

  const exportCsv = () =>
    exportToCsv('purchases', table.all || inRange, [
      { label: 'PO #', key: 'poNumber' },
      { label: 'Date', value: (p) => formatDate(p.createdAt) },
      { label: 'Supplier', key: 'supplierName' },
      { label: 'Branch', value: (p) => branchMap[p.branchId]?.name || '' },
      { label: 'Items', value: (p) => p.items.length },
      { label: 'Subtotal', key: 'subtotal' },
      { label: 'Tax', key: 'tax' },
      { label: 'Shipping', key: 'shipping' },
      { label: 'Total', key: 'total' },
      { label: 'Paid', key: 'paidAmount' },
      { label: 'Due', value: (p) => Math.max(0, p.total - p.paidAmount) },
      { label: 'Payment status', key: 'paymentStatus' },
      { label: 'Status', key: 'status' },
      { label: 'Expected', value: (p) => (p.expectedDate ? formatDate(p.expectedDate) : '') },
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Purchases"
        description="Purchase orders from suppliers and stock receiving."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!inRange.length}>Export CSV</Button>
            {canManage && <Button icon={Plus} onClick={() => navigate('/app/purchases/new')}>Create purchase</Button>}
          </>
        }
      />
      <DateRangeFilter value={range} onChange={setRange} allowAll presets={['30d', 'month', 'last_month', '90d', 'year']} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Purchase orders" value={inRange.length} icon={ClipboardList} loading={isLoading} />
        <StatCard label="Purchase value" value={money(totalValue)} icon={Wallet} tone="blue" loading={isLoading} />
        <StatCard label="Awaiting delivery" value={pending} icon={Truck} tone="amber" loading={isLoading} hint="ordered or partial" />
        <StatCard label="Payable to suppliers" value={money(due)} icon={AlertCircle} tone={due > 0 ? 'red' : 'slate'} loading={isLoading} />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search PO number or supplier…" className="w-full lg:max-w-xs" />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:ml-auto">
            <Filter label="Statuses" value={table.filters.status} onChange={(v) => table.setFilter('status', v)} options={PURCHASE_STATUSES} />
            <Filter label="Payments" value={table.filters.paymentStatus} onChange={(v) => table.setFilter('paymentStatus', v)} options={PAY_STATUSES} />
            <Filter label="Suppliers" value={table.filters.supplierId} onChange={(v) => table.setFilter('supplierId', v)} options={supplierOptions} />
            {table.hasActiveFilters && <Button variant="ghost" size="sm" className="h-10" onClick={table.resetFilters}>Reset</Button>}
          </div>
        </TableToolbar>
        <DataTable columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} onRowClick={(p) => navigate(`/app/purchases/${p.id}`)} />
      </Card>
    </div>
  );
}

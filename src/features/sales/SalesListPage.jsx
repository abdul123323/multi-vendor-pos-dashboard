import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, MonitorSmartphone, Printer, Receipt, RotateCcw, ShoppingBag, Wallet, AlertCircle } from 'lucide-react';
import { Card, PageHeader, StatCard, StatusBadge, SearchInput, Badge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange, inDateRange } from '@/components/common/DateRangeFilter';
import { RowActions } from '@/components/common/RowActions';
import { useSales } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { usePermission } from '@/store/authStore';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { exportToCsv, formatDateTime, sum } from '@/utils/helpers';

export const PAYMENT_STATUS_OPTIONS = [
  { value: 'paid', label: 'Paid' },
  { value: 'partial', label: 'Partial' },
  { value: 'unpaid', label: 'Unpaid' },
  { value: 'partially_refunded', label: 'Partially refunded' },
  { value: 'refunded', label: 'Refunded' },
];
export const SALE_STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'partially_returned', label: 'Partially returned' },
  { value: 'returned', label: 'Returned' },
];
const METHOD_OPTIONS = Object.entries(PAYMENT_METHOD_LABEL).map(([value, label]) => ({ value, label }));

function FilterSelect({ value, onChange, options, label }) {
  return (
    <select value={value || 'all'} onChange={(e) => onChange(e.target.value)} className="input h-10 w-full lg:w-44" aria-label={label}>
      <option value="all">All {label.toLowerCase()}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>{o.label}</option>
      ))}
    </select>
  );
}

export default function SalesListPage() {
  const navigate = useNavigate();
  const money = useMoney();
  const canPos = usePermission('pos.use');
  const { data: sales = [], isLoading, error, refetch } = useSales();
  const { branchOptions, branchMap } = useLookups();
  const [range, setRange] = useState(defaultRange('30d'));

  const inRange = useMemo(() => sales.filter((s) => range.preset === 'all' || inDateRange(s.createdAt, range)), [sales, range]);
  const table = useTableState(inRange, { searchKeys: ['invoiceNo', 'customerName', 'cashierName'], initialSort: 'createdAt', initialDir: 'desc' });

  const revenue = sum(inRange, (s) => s.total - (s.refundedTotal || 0));
  const outstanding = sum(inRange, (s) => s.amountDue || 0);
  const refunds = sum(inRange, (s) => s.refundedTotal || 0);

  const columns = [
    { key: 'invoiceNo', header: 'Invoice', sortable: true, render: (s) => <span className="font-medium text-brand-600 dark:text-brand-200">{s.invoiceNo}</span> },
    { key: 'createdAt', header: 'Date', sortable: true, render: (s) => <span className="whitespace-nowrap">{formatDateTime(s.createdAt)}</span> },
    { key: 'customerName', header: 'Customer', sortable: true, render: (s) => <span className="text-slate-900 dark:text-white">{s.customerName}</span> },
    { key: 'branchId', header: 'Branch', render: (s) => branchMap[s.branchId]?.name || '—' },
    { key: 'items', header: 'Items', align: 'right', render: (s) => s.items.length },
    { key: 'paymentMethod', header: 'Method', render: (s) => <Badge tone="gray">{PAYMENT_METHOD_LABEL[s.paymentMethod] || s.paymentMethod}</Badge> },
    { key: 'total', header: 'Total', sortable: true, align: 'right', render: (s) => <span className="font-medium tabular-nums">{money(s.total)}</span> },
    { key: 'paymentStatus', header: 'Payment', render: (s) => <StatusBadge status={s.paymentStatus} /> },
    { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.status} /> },
    {
      key: 'actions', header: '', align: 'right',
      render: (s) => (
        <RowActions items={[
          { label: 'View details', icon: Eye, onClick: () => navigate(`/app/sales/${s.id}`) },
          { label: 'Print invoice', icon: Printer, onClick: () => navigate(`/app/sales/${s.id}?print=1`) },
          { label: 'Return / refund', icon: RotateCcw, onClick: () => navigate(`/app/sales/${s.id}?return=1`), hidden: s.status === 'returned' },
        ]} />
      ),
    },
  ];

  const exportCsv = () =>
    exportToCsv(`sales-${range.from || 'all'}-${range.to || ''}`, table.all || inRange, [
      { label: 'Invoice', key: 'invoiceNo' },
      { label: 'Date', value: (s) => formatDateTime(s.createdAt) },
      { label: 'Customer', key: 'customerName' },
      { label: 'Branch', value: (s) => branchMap[s.branchId]?.name || '' },
      { label: 'Cashier', key: 'cashierName' },
      { label: 'Items', value: (s) => s.items.length },
      { label: 'Subtotal', key: 'subtotal' },
      { label: 'Discount', key: 'discountTotal' },
      { label: 'Tax', key: 'taxTotal' },
      { label: 'Total', key: 'total' },
      { label: 'Paid', key: 'amountPaid' },
      { label: 'Due', key: 'amountDue' },
      { label: 'Refunded', value: (s) => s.refundedTotal || 0 },
      { label: 'Method', value: (s) => PAYMENT_METHOD_LABEL[s.paymentMethod] || s.paymentMethod },
      { label: 'Payment status', key: 'paymentStatus' },
      { label: 'Status', key: 'status' },
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales"
        description="All completed checkouts, invoices and their payment status."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!inRange.length}>Export CSV</Button>
            {canPos && <Button icon={MonitorSmartphone} onClick={() => navigate('/pos')}>New sale</Button>}
          </>
        }
      />
      <DateRangeFilter value={range} onChange={setRange} allowAll presets={['today', '7d', '30d', 'month', 'last_month', '90d', 'year']} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Invoices" value={inRange.length} icon={Receipt} loading={isLoading} />
        <StatCard label="Net revenue" value={money(revenue)} icon={Wallet} tone="green" loading={isLoading} hint={`Avg ${money(inRange.length ? revenue / inRange.length : 0)}`} />
        <StatCard label="Outstanding" value={money(outstanding)} icon={AlertCircle} tone={outstanding > 0 ? 'amber' : 'slate'} loading={isLoading} hint={`${inRange.filter((s) => s.amountDue > 0).length} invoices`} />
        <StatCard label="Refunded" value={money(refunds)} icon={ShoppingBag} tone="red" loading={isLoading} />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search invoice, customer or cashier…" className="w-full lg:max-w-xs" />
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap lg:ml-auto">
            <FilterSelect label="Payment" value={table.filters.paymentStatus} onChange={(v) => table.setFilter('paymentStatus', v)} options={PAYMENT_STATUS_OPTIONS} />
            <FilterSelect label="Methods" value={table.filters.paymentMethod} onChange={(v) => table.setFilter('paymentMethod', v)} options={METHOD_OPTIONS} />
            <FilterSelect label="Branches" value={table.filters.branchId} onChange={(v) => table.setFilter('branchId', v)} options={branchOptions} />
            <FilterSelect label="Statuses" value={table.filters.status} onChange={(v) => table.setFilter('status', v)} options={SALE_STATUS_OPTIONS} />
            {table.hasActiveFilters && <Button variant="ghost" size="sm" className="h-10" onClick={table.resetFilters}>Reset</Button>}
          </div>
        </TableToolbar>
        <DataTable columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} onRowClick={(s) => navigate(`/app/sales/${s.id}`)} />
      </Card>
    </div>
  );
}

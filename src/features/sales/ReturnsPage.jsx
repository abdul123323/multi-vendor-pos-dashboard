import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Download, PackageCheck, Plus, RotateCcw, Search, Undo2, Wallet } from 'lucide-react';
import { Badge, Card, PageHeader, SearchInput, StatCard } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/modals/Modal';
import { Input } from '@/components/forms/fields';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange, inDateRange } from '@/components/common/DateRangeFilter';
import { useReturns, useSales } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { exportToCsv, formatDateTime, formatNumber, sum } from '@/utils/helpers';
import { REFUND_METHODS } from './ReturnModal';

const METHOD_LABEL = Object.fromEntries(REFUND_METHODS.map((m) => [m.value, m.label.split(' (')[0]]));

export default function ReturnsPage() {
  const navigate = useNavigate();
  const money = useMoney();
  const { data: returns = [], isLoading, error, refetch } = useReturns();
  const { branchOptions, branchMap } = useLookups();
  const [range, setRange] = useState(defaultRange('90d'));
  const [lookupOpen, setLookupOpen] = useState(false);

  const inRange = useMemo(() => returns.filter((r) => range.preset === 'all' || inDateRange(r.createdAt, range)), [returns, range]);
  const table = useTableState(inRange, { searchKeys: ['returnNo', 'invoiceNo', 'customerName', 'reason', 'processedBy'], initialSort: 'createdAt', initialDir: 'desc' });

  const total = sum(inRange, (r) => r.refundAmount);
  const units = sum(inRange, (r) => sum(r.items, (i) => i.qty));
  const restocked = inRange.filter((r) => r.restock).length;

  const columns = [
    { key: 'returnNo', header: 'Return #', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.returnNo}</span> },
    { key: 'createdAt', header: 'Date', sortable: true, render: (r) => <span className="whitespace-nowrap">{formatDateTime(r.createdAt)}</span> },
    { key: 'invoiceNo', header: 'Invoice', sortable: true, render: (r) => <span className="font-medium text-brand-600 dark:text-brand-200">{r.invoiceNo}</span> },
    { key: 'customerName', header: 'Customer' },
    { key: 'items', header: 'Items', render: (r) => <span className="text-sm">{r.items.map((i) => `${formatNumber(i.qty, 3)} × ${i.name}`).join(', ')}</span>, className: 'max-w-xs' },
    { key: 'refundMethod', header: 'Refund via', render: (r) => <Badge tone="purple">{METHOD_LABEL[r.refundMethod] || r.refundMethod}</Badge> },
    { key: 'restock', header: 'Stock', render: (r) => (r.restock ? <Badge tone="green">Restocked</Badge> : <Badge tone="red">Defective</Badge>) },
    { key: 'refundAmount', header: 'Amount', sortable: true, align: 'right', render: (r) => <span className="font-medium tabular-nums">{money(r.refundAmount)}</span> },
  ];

  const exportCsv = () =>
    exportToCsv('returns', table.all || inRange, [
      { label: 'Return #', key: 'returnNo' },
      { label: 'Date', value: (r) => formatDateTime(r.createdAt) },
      { label: 'Invoice', key: 'invoiceNo' },
      { label: 'Customer', key: 'customerName' },
      { label: 'Branch', value: (r) => branchMap[r.branchId]?.name || '' },
      { label: 'Items', value: (r) => r.items.map((i) => `${i.qty} x ${i.name}`).join('; ') },
      { label: 'Refund method', value: (r) => METHOD_LABEL[r.refundMethod] || r.refundMethod },
      { label: 'Restocked', value: (r) => (r.restock ? 'Yes' : 'No') },
      { label: 'Reason', key: 'reason' },
      { label: 'Processed by', key: 'processedBy' },
      { label: 'Amount', key: 'refundAmount' },
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Returns & Refunds"
        description="Track returned items and refunds issued against sales invoices."
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!inRange.length}>Export CSV</Button>
            <Button icon={Plus} onClick={() => setLookupOpen(true)}>New return</Button>
          </>
        }
      />
      <DateRangeFilter value={range} onChange={setRange} allowAll presets={['7d', '30d', 'month', '90d', 'year']} />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Returns" value={inRange.length} icon={Undo2} loading={isLoading} />
        <StatCard label="Total refunded" value={money(total)} icon={Wallet} tone="red" loading={isLoading} />
        <StatCard label="Units returned" value={formatNumber(units, 2)} icon={RotateCcw} tone="amber" loading={isLoading} />
        <StatCard label="Restocked" value={`${restocked} / ${inRange.length}`} icon={PackageCheck} tone="green" loading={isLoading} />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search return, invoice, customer…" className="w-full lg:max-w-xs" />
          <div className="flex flex-col gap-2 sm:flex-row lg:ml-auto">
            <select value={table.filters.refundMethod || 'all'} onChange={(e) => table.setFilter('refundMethod', e.target.value)} className="input h-10 w-full lg:w-48" aria-label="Refund method">
              <option value="all">All refund methods</option>
              {REFUND_METHODS.map((m) => <option key={m.value} value={m.value}>{METHOD_LABEL[m.value]}</option>)}
            </select>
            <select value={table.filters.branchId || 'all'} onChange={(e) => table.setFilter('branchId', e.target.value)} className="input h-10 w-full lg:w-44" aria-label="Branch">
              <option value="all">All branches</option>
              {branchOptions.map((b) => <option key={b.value} value={b.value}>{b.label}</option>)}
            </select>
          </div>
        </TableToolbar>
        <DataTable columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} onRowClick={(r) => navigate(`/app/sales/${r.saleId}`)} />
        {!isLoading && table.total > 0 && (
          <div className="flex justify-end border-t px-5 py-3 text-sm">
            <span className="text-slate-500">Filtered total&nbsp;</span>
            <span className="font-semibold tabular-nums">{money(sum(table.all || [], (r) => r.refundAmount))}</span>
          </div>
        )}
      </Card>
      <InvoiceLookupModal open={lookupOpen} onClose={() => setLookupOpen(false)} money={money} onSelect={(sale) => navigate(`/app/sales/${sale.id}?return=1`)} />
    </div>
  );
}

/** Find an invoice to process a return against */
function InvoiceLookupModal({ open, onClose, onSelect, money }) {
  const { data: sales = [], isLoading } = useSales();
  const [q, setQ] = useState('');
  const term = q.trim().toLowerCase();
  const matches = useMemo(() => {
    if (!term) return sales.filter((s) => s.status !== 'returned').slice(0, 8);
    return sales.filter((s) => s.invoiceNo.toLowerCase().includes(term) || s.customerName.toLowerCase().includes(term)).slice(0, 12);
  }, [sales, term]);
  const exact = sales.find((s) => s.invoiceNo.toLowerCase() === term);

  const submit = (e) => {
    e.preventDefault();
    const target = exact || (matches.length === 1 ? matches[0] : null);
    if (target) onSelect(target);
  };

  return (
    <Modal open={open} onClose={onClose} title="New return" description="Scan or type the invoice number from the customer's receipt." size="md">
      <form onSubmit={submit} className="space-y-4">
        <Input autoFocus prefix={<Search className="h-4 w-4" />} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Invoice number or customer name" data-scanner-input="true" />
        <div className="max-h-80 divide-y overflow-y-auto rounded-lg border dark:divide-slate-800">
          {isLoading ? (
            <p className="p-4 text-sm text-slate-500">Loading invoices…</p>
          ) : matches.length ? (
            matches.map((s) => {
              const disabled = s.status === 'returned';
              return (
                <button key={s.id} type="button" disabled={disabled} onClick={() => onSelect(s)} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 dark:hover:bg-slate-800/50">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-white">{s.invoiceNo}</p>
                    <p className="truncate text-xs text-slate-500">{s.customerName} · {formatDateTime(s.createdAt)} · {s.items.length} item(s)</p>
                  </div>
                  <div className="text-right">
                    <p className="font-medium tabular-nums">{money(s.total)}</p>
                    {disabled && <p className="text-xs text-violet-600">Fully returned</p>}
                  </div>
                </button>
              );
            })
          ) : (
            <p className="p-4 text-sm text-slate-500">No invoice matches “{q}”.</p>
          )}
        </div>
      </form>
    </Modal>
  );
}

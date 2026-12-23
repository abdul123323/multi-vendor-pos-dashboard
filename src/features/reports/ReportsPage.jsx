import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Download, Info, Printer, RefreshCw } from 'lucide-react';
import { Card, CardHeader, ErrorState, PageHeader, SearchInput, StatCard, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange } from '@/components/common/DateRangeFilter';
import { useReport } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { exportToCsv, formatDate, formatDateTime, cn } from '@/utils/helpers';
import { printElement } from '@/utils/print';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { REPORT_TABS, buildReport } from './reportConfig';

const PRINT_ID = 'report-print-area';
const TAB_VALUES = REPORT_TABS.map((t) => t.value);

export default function ReportsPage() {
  const [params, setParams] = useSearchParams();
  const tab = TAB_VALUES.includes(params.get('tab')) ? params.get('tab') : 'sales';
  const tabMeta = REPORT_TABS.find((t) => t.value === tab);
  const [range, setRange] = useState(() => defaultRange('30d'));
  const [branchId, setBranchId] = useState('all');
  const { branches } = useLookups();
  const money = useMoney();

  const query = useMemo(() => ({ from: tabMeta.pointInTime ? undefined : range.from || undefined, to: tabMeta.pointInTime ? undefined : range.to || undefined, branchId }), [tabMeta.pointInTime, range.from, range.to, branchId]);
  const { data, isLoading, isFetching, isPlaceholderData, error, refetch } = useReport(tab, query);
  // placeholderData keeps the previous tab's payload while loading; never render it under a different tab
  const fresh = !!data && !isPlaceholderData;
  const report = useMemo(() => buildReport(tab, fresh ? data : null, money), [tab, data, fresh, money]);

  const branchName = branchId === 'all' ? 'All branches' : branches.find((b) => b.id === branchId)?.name;
  const periodLabel = tabMeta.pointInTime ? `As of ${formatDate(new Date())}` : `${range.from ? formatDate(range.from) : 'Start'} – ${range.to ? formatDate(range.to) : 'Today'}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports & Analytics"
        description="Sales, profit, stock and payment insights across your branches."
        actions={
          <>
            <Button variant="secondary" icon={RefreshCw} onClick={() => refetch()} loading={isFetching && !isLoading}>Refresh</Button>
            <Button variant="secondary" icon={Printer} onClick={() => printElement(PRINT_ID, `${tabMeta.label} Report — ${branchName} — ${periodLabel}`)} disabled={isLoading || !!error}>Print</Button>
          </>
        }
      />

      <Card className="overflow-hidden">
        <div className="px-4 pt-2">
          <Tabs tabs={REPORT_TABS} value={tab} onChange={(t) => setParams({ tab: t }, { replace: true })} />
        </div>
        <div className="flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
          {tabMeta.pointInTime ? (
            <p className="flex items-center gap-2 text-sm text-slate-500">
              <Info className="h-4 w-4" /> Point-in-time report — reflects current stock levels.
            </p>
          ) : (
            <DateRangeFilter value={range} onChange={setRange} presets={['today', '7d', '30d', 'month', 'last_month', '90d', 'year']} />
          )}
          <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input h-9 w-full xl:w-56" aria-label="Branch">
            <option value="all">All branches</option>
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        </div>
      </Card>

      {error ? (
        <Card>
          <ErrorState error={error} onRetry={refetch} />
        </Card>
      ) : (
        <div id={PRINT_ID} className="space-y-6">
          <p className="hidden text-sm text-slate-500 print:block">{branchName} · {periodLabel}</p>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {(report.stats.length ? report.stats : Array.from({ length: 4 }, (_, i) => ({ label: '', key: i }))).map((s, i) => (
              <StatCard key={s.label || i} label={s.label || 'Loading'} value={s.value} icon={s.icon} tone={s.tone} hint={s.hint} loading={!fresh} />
            ))}
          </div>

          {report.charts?.length > 0 && (
            <div className="grid gap-6 lg:grid-cols-3">
              {report.charts.map((c) => (
                <Card key={c.title} className={cn(c.span === 3 ? 'lg:col-span-3' : c.span === 2 ? 'lg:col-span-2' : '')}>
                  <CardHeader title={c.title} subtitle={c.subtitle} />
                  <div className="p-5">{fresh ? c.node : <div className="h-[260px] animate-pulse rounded-md bg-slate-100 dark:bg-slate-800" />}</div>
                </Card>
              ))}
            </div>
          )}

          <ReportTable key={tab} tab={tab} table={report.table} loading={!fresh} />

          {fresh && report.extra && <ExtraTable key={`${tab}-extra`} extra={report.extra} money={money} />}
        </div>
      )}
    </div>
  );
}

function csvColumnsFor(columns) {
  return columns.filter((c) => typeof c.header === 'string').map((c) => ({ label: c.header, key: c.key, value: c.csv }));
}

function ReportTable({ tab, table: cfg, loading }) {
  const table = useTableState(cfg.rows, { searchKeys: cfg.searchKeys, initialSort: cfg.initialSort, initialDir: cfg.initialDir, pageSize: 10 });
  const exportCsv = () => exportToCsv(`${tab}-report-${new Date().toISOString().slice(0, 10)}`, table.all || cfg.rows, csvColumnsFor(cfg.columns));

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={cfg.title}
        subtitle={loading ? 'Loading…' : `${table.total} record${table.total === 1 ? '' : 's'}`}
        action={
          <div className="no-print flex flex-wrap items-center gap-2">
            {cfg.searchKeys?.length > 0 && <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search…" className="w-full sm:w-56" />}
            <Button variant="secondary" size="sm" icon={Download} onClick={exportCsv} disabled={loading || !table.total}>
              Export CSV
            </Button>
          </div>
        }
      />
      <DataTable columns={cfg.columns} table={table} loading={loading} />
    </Card>
  );
}

function ExtraTable({ extra, money }) {
  const columns = extra.refunds
    ? [
        { key: 'returnNo', header: 'Return', sortable: true, render: (r) => <span className="font-medium">{r.returnNo}</span> },
        { key: 'invoiceNo', header: 'Invoice', render: (r) => <Link to={`/app/sales/${r.saleId}`} className="font-medium text-brand-600 hover:underline">{r.invoiceNo}</Link> },
        { key: 'createdAt', header: 'Date', sortable: true, render: (r) => formatDateTime(r.createdAt), csv: (r) => formatDateTime(r.createdAt) },
        { key: 'customerName', header: 'Customer' },
        { key: 'refundMethod', header: 'Method', render: (r) => PAYMENT_METHOD_LABEL[r.refundMethod] || r.refundMethod },
        { key: 'refundAmount', header: 'Amount', align: 'right', sortable: true, render: (r) => money(r.refundAmount) },
      ]
    : [
        { key: 'name', header: 'Product', sortable: true, render: (r) => <Link to={`/app/products/${r.id}`} className="font-medium text-brand-600 hover:underline">{r.name}</Link> },
        { key: 'sku', header: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
        { key: 'stock', header: 'In stock', align: 'right', sortable: true },
      ];
  const table = useTableState(extra.rows, { searchKeys: ['name', 'sku', 'returnNo', 'invoiceNo', 'customerName'], pageSize: 10 });
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={extra.title}
        subtitle={extra.subtitle}
        action={
          <Button variant="secondary" size="sm" icon={Download} className="no-print" onClick={() => exportToCsv(extra.title.toLowerCase().replace(/\s+/g, '-'), table.all || extra.rows, csvColumnsFor(columns))}>
            Export CSV
          </Button>
        }
      />
      <TableToolbar className="no-print">
        <SearchInput value={table.search} onChange={table.setSearch} className="w-full sm:w-64" />
      </TableToolbar>
      <DataTable columns={columns} table={table} />
    </Card>
  );
}

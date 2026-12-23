import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Printer } from 'lucide-react';
import { productHooks, useMovements, useReport } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { Badge, Card, CardHeader, SearchInput, StatCard } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange, inDateRange } from '@/components/common/DateRangeFilter';
import { BarsChart } from '@/components/charts';
import { useTableState } from '@/hooks/useTableState';
import { MOVEMENT_TYPES } from '@/utils/constants';
import { exportToCsv, formatDateTime, formatNumber } from '@/utils/helpers';
import { printElement } from '@/utils/print';
import { stockStatus, totalStock } from '@/utils/pos';

const Tools = ({ onCsv, printId, title, children }) => (
  <div className="flex gap-2">
    {children}
    <Button variant="secondary" size="sm" icon={Download} onClick={onCsv}>CSV</Button>
    <Button variant="secondary" size="sm" icon={Printer} onClick={() => printElement(printId, title)}>Print</Button>
  </div>
);

/** Matrix of products × branches */
export function StockTab() {
  const { branches, categoryMap, categoryOptions } = useLookups();
  const { data = [], isLoading } = productHooks.useList();
  const rows = useMemo(() => data.filter((p) => p.status !== 'archived').map((p) => ({ ...p, total: totalStock(p), level: stockStatus(p).label, categoryName: categoryMap[p.categoryId]?.name })), [data, categoryMap]);
  const table = useTableState(rows, { searchKeys: ['name', 'sku', 'barcode'], initialSort: 'name', pageSize: 20 });
  const cols = [
    { key: 'name', header: 'Product', sortable: true, render: (p) => <Link to={`/app/products/${p.id}`} className="font-medium text-slate-900 hover:text-brand-600 dark:text-white"><span className="line-clamp-1">{p.name}</span><span className="font-mono text-xs font-normal text-slate-500">{p.sku}</span></Link> },
    { key: 'categoryName', header: 'Category', sortable: true },
    ...branches.map((b) => ({ key: `stock.${b.id}`, header: b.code || b.name, align: 'right', sortable: true, render: (p) => <span className={Number(p.stock?.[b.id] || 0) <= 0 ? 'text-slate-400' : ''}>{formatNumber(p.stock?.[b.id] || 0, 2)}</span> })),
    { key: 'total', header: 'Total', align: 'right', sortable: true, render: (p) => <span className="font-semibold">{formatNumber(p.total, 2)} <span className="text-xs font-normal text-slate-500">{p.unit}</span></span> },
    { key: 'minStock', header: 'Min', align: 'right' },
    { key: 'level', header: 'Level', sortable: true, render: (p) => <Badge tone={p.level === 'In stock' ? 'green' : p.level === 'Low stock' ? 'amber' : 'red'}>{p.level}</Badge> },
  ];
  return (
    <Card className="overflow-hidden">
      <TableToolbar>
        <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search products…" className="w-full lg:max-w-xs" />
        <select value={table.filters.categoryId || 'all'} onChange={(e) => table.setFilter('categoryId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Category">
          <option value="all">All categories</option>
          {categoryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <select value={table.filters.level || 'all'} onChange={(e) => table.setFilter('level', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Level">
          <option value="all">All levels</option><option>In stock</option><option>Low stock</option><option>Out of stock</option>
        </select>
        <div className="flex-1" />
        <Tools printId="stock-matrix" title="Current stock" onCsv={() => exportToCsv('current-stock', table.all, [{ label: 'Product', key: 'name' }, { label: 'SKU', key: 'sku' }, ...branches.map((b) => ({ label: b.name, value: (p) => p.stock?.[b.id] || 0 })), { label: 'Total', key: 'total' }, { label: 'Unit', key: 'unit' }, { label: 'Level', key: 'level' }])} />
      </TableToolbar>
      <div id="stock-matrix"><DataTable columns={cols} table={table} loading={isLoading} /></div>
    </Card>
  );
}

export function LowStockTab({ rows }) {
  const { branches } = useLookups();
  const table = useTableState(rows.map((p) => ({ ...p, total: totalStock(p), shortfall: Math.max(0, p.minStock - totalStock(p)) })), { searchKeys: ['name', 'sku'], initialSort: 'total' });
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Low stock alerts" subtitle="Products at or below their minimum stock level" action={<Link to="/app/purchases/new"><Button size="sm">Create purchase order</Button></Link>} />
      <DataTable
        table={table}
        columns={[
          { key: 'name', header: 'Product', sortable: true, render: (p) => <Link to={`/app/products/${p.id}`} className="font-medium hover:text-brand-600">{p.name}</Link> },
          { key: 'sku', header: 'SKU', render: (p) => <span className="font-mono text-xs">{p.sku}</span> },
          ...branches.map((b) => ({ key: b.id, header: b.code || b.name, align: 'right', render: (p) => formatNumber(p.stock?.[b.id] || 0, 2) })),
          { key: 'total', header: 'On hand', sortable: true, align: 'right', render: (p) => <span className={p.total <= 0 ? 'font-semibold text-red-600' : 'font-semibold text-amber-600'}>{formatNumber(p.total, 2)} {p.unit}</span> },
          { key: 'minStock', header: 'Minimum', align: 'right' },
          { key: 'shortfall', header: 'Reorder ≥', sortable: true, align: 'right', render: (p) => formatNumber(p.shortfall, 2) },
        ]}
      />
    </Card>
  );
}

export function MovementsTab() {
  const { branchMap, branchOptions } = useLookups();
  const { data: moves = [], isLoading } = useMovements();
  const { data: products = [] } = productHooks.useList();
  const [range, setRange] = useState(defaultRange('30d'));
  const pmap = useMemo(() => Object.fromEntries(products.map((p) => [p.id, p])), [products]);
  const rows = useMemo(() => moves.filter((m) => range.preset === 'all' || inDateRange(m.createdAt, range)).map((m) => ({ ...m, productName: pmap[m.productId]?.name || '—', unit: pmap[m.productId]?.unit })), [moves, range, pmap]);
  const table = useTableState(rows, { searchKeys: ['productName', 'reference', 'note', 'userName'] });
  return (
    <Card className="overflow-hidden">
      <TableToolbar>
        <SearchInput value={table.search} onChange={table.setSearch} placeholder="Product, reference, user…" className="w-full lg:max-w-xs" />
        <select value={table.filters.type || 'all'} onChange={(e) => table.setFilter('type', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Type">
          <option value="all">All types</option>
          {Object.entries(MOVEMENT_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
        <select value={table.filters.branchId || 'all'} onChange={(e) => table.setFilter('branchId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Branch">
          <option value="all">All branches</option>
          {branchOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
        <div className="flex-1" />
        <Tools printId="moves" title="Stock movements" onCsv={() => exportToCsv('stock-movements', table.all, [{ label: 'Date', value: (m) => formatDateTime(m.createdAt) }, { label: 'Type', value: (m) => MOVEMENT_TYPES[m.type] }, { label: 'Product', key: 'productName' }, { label: 'Branch', value: (m) => branchMap[m.branchId]?.name }, { label: 'Qty', key: 'qty' }, { label: 'Reference', key: 'reference' }, { label: 'Note', key: 'note' }, { label: 'User', key: 'userName' }])} />
      </TableToolbar>
      <div className="border-b px-4 py-3"><DateRangeFilter value={range} onChange={setRange} allowAll /></div>
      <div id="moves">
        <DataTable
          table={table}
          loading={isLoading}
          columns={[
            { key: 'createdAt', header: 'Date', render: (m) => formatDateTime(m.createdAt) },
            { key: 'type', header: 'Type', render: (m) => <Badge tone={m.qty >= 0 ? 'green' : 'red'}>{MOVEMENT_TYPES[m.type] || m.type}</Badge> },
            { key: 'productName', header: 'Product', render: (m) => <Link to={`/app/products/${m.productId}`} className="hover:text-brand-600">{m.productName}</Link> },
            { key: 'branchId', header: 'Branch', render: (m) => branchMap[m.branchId]?.name || '—' },
            { key: 'qty', header: 'Qty', align: 'right', render: (m) => <span className={m.qty >= 0 ? 'font-medium text-emerald-600' : 'font-medium text-red-600'}>{m.qty > 0 ? '+' : ''}{formatNumber(m.qty, 3)} {m.unit}</span> },
            { key: 'reference', header: 'Reference', render: (m) => <span className="font-mono text-xs">{m.reference}</span> },
            { key: 'note', header: 'Note', render: (m) => <span className="line-clamp-1">{m.note || '—'}</span> },
            { key: 'userName', header: 'User' },
          ]}
        />
      </div>
    </Card>
  );
}

export function ValuationTab() {
  const money = useMoney();
  const [branchId, setBranchId] = useState('all');
  const { branchOptions } = useLookups();
  const { data, isLoading } = useReport('valuation', { branchId });
  const r = data || {};
  const table = useTableState(r.rows || [], { searchKeys: ['name', 'sku', 'category'], initialSort: 'costValue', initialDir: 'desc' });
  const s = r.summary || {};
  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input h-9 w-auto pr-8" aria-label="Branch">
          <option value="all">All branches</option>
          {branchOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Cost value" value={money(s.costValue)} loading={isLoading} tone="indigo" />
        <StatCard label="Retail value" value={money(s.retailValue)} loading={isLoading} tone="green" />
        <StatCard label="Potential profit" value={money((s.retailValue || 0) - (s.costValue || 0))} loading={isLoading} tone="blue" />
        <StatCard label="Products valued" value={s.products ?? 0} loading={isLoading} tone="slate" />
      </div>
      <Card>
        <CardHeader title="Value by category" />
        <div className="p-5"><BarsChart loading={isLoading} data={r.byCategory} xKey="category" series={[{ key: 'costValue', label: 'Cost value' }, { key: 'retailValue', label: 'Retail value' }]} format={money} height={260} /></div>
      </Card>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} className="w-full lg:max-w-xs" />
          <div className="flex-1" />
          <Tools printId="valuation" title="Inventory valuation" onCsv={() => exportToCsv('inventory-valuation', table.all, [{ label: 'Product', key: 'name' }, { label: 'SKU', key: 'sku' }, { label: 'Category', key: 'category' }, { label: 'Qty', key: 'qty' }, { label: 'Cost price', key: 'costPrice' }, { label: 'Cost value', key: 'costValue' }, { label: 'Retail value', key: 'retailValue' }])} />
        </TableToolbar>
        <div id="valuation">
          <DataTable
            table={table}
            loading={isLoading}
            columns={[
              { key: 'name', header: 'Product', sortable: true, render: (p) => <span className="font-medium">{p.name}</span> },
              { key: 'category', header: 'Category', sortable: true },
              { key: 'qty', header: 'Qty', align: 'right', sortable: true, render: (p) => `${formatNumber(p.qty, 2)} ${p.unit}` },
              { key: 'costPrice', header: 'Unit cost', align: 'right', render: (p) => money(p.costPrice) },
              { key: 'costValue', header: 'Cost value', align: 'right', sortable: true, render: (p) => money(p.costValue) },
              { key: 'retailValue', header: 'Retail value', align: 'right', sortable: true, render: (p) => money(p.retailValue) },
            ]}
          />
        </div>
      </Card>
    </div>
  );
}

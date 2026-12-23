import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Barcode, CheckCircle2, Download, Eye, FilterX, LayoutGrid, List, Package, Pencil, Plus, Printer, Trash2, XCircle } from 'lucide-react';
import { productHooks } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { usePermission } from '@/store/authStore';
import { Badge, Card, EmptyState, ErrorState, PageHeader, SearchInput, Skeleton, StatusBadge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar, BulkBar, Pagination } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { useTableState } from '@/hooks/useTableState';
import { stockStatus, totalStock } from '@/utils/pos';
import { cn, exportToCsv, formatNumber } from '@/utils/helpers';
import { printElement } from '@/utils/print';
import { ProductThumb, TrackingBadges } from './productUi';

export default function ProductListPage() {
  const navigate = useNavigate();
  const money = useMoney();
  const canManage = usePermission('products.manage');
  const { categoryMap, brandMap, categoryOptions, brandOptions } = useLookups();
  const { data = [], isLoading, error, refetch } = productHooks.useList();
  const [view, setView] = useState(() => localStorage.getItem('rp-products-view') || 'table');
  const [stockFilter, setStockFilter] = useState('all');

  const rows = useMemo(
    () =>
      data.map((p) => ({ ...p, totalStock: totalStock(p), stockLabel: stockStatus(p).label, categoryName: categoryMap[p.categoryId]?.name || '', brandName: brandMap[p.brandId]?.name || '' })),
    [data, categoryMap, brandMap],
  );
  const filterFn = useMemo(() => (stockFilter === 'all' ? null : (p) => p.stockLabel === stockFilter), [stockFilter]);
  const table = useTableState(rows, { searchKeys: ['name', 'sku', 'barcode', 'brandName', 'categoryName'], initialSort: 'name', pageSize: view === 'grid' ? 20 : 10, filterFn });

  const remove = productHooks.useRemove({ success: (r) => (r.archived ? 'Product has sales history and was archived' : 'Product deleted') });
  const bulkRemove = productHooks.useBulkRemove({ onSuccess: () => table.clearSelection() });
  const bulkUpdate = productHooks.useBulkUpdate({ onSuccess: () => table.clearSelection() });

  const setViewMode = (v) => {
    setView(v);
    localStorage.setItem('rp-products-view', v);
    table.setPageSize(v === 'grid' ? 20 : 10);
  };
  const del = (p) =>
    confirm({
      title: 'Delete product?',
      message: `“${p.name}” will be removed. Products with sales history are archived instead to keep reports intact.`,
      confirmText: 'Delete',
      onConfirm: () => remove.mutateAsync(p.id),
    });
  const actions = (p) => [
    { label: 'View details', icon: Eye, onClick: () => navigate(`/app/products/${p.id}`) },
    canManage && { label: 'Edit', icon: Pencil, onClick: () => navigate(`/app/products/${p.id}/edit`) },
    { label: 'Print label', icon: Barcode, onClick: () => navigate(`/app/barcodes?products=${p.id}`) },
    canManage && { divider: true },
    canManage && { label: 'Delete', icon: Trash2, danger: true, onClick: () => del(p) },
  ].filter(Boolean);

  const columns = [
    {
      key: 'name',
      header: 'Product',
      sortable: true,
      render: (p) => (
        <div className="flex min-w-[220px] items-center gap-3">
          <ProductThumb product={p} />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-white">{p.name}</p>
            <p className="truncate font-mono text-xs text-slate-500">{p.sku}</p>
          </div>
        </div>
      ),
    },
    { key: 'categoryName', header: 'Category', sortable: true, render: (p) => p.categoryName || '—' },
    { key: 'brandName', header: 'Brand', sortable: true, render: (p) => p.brandName || '—' },
    { key: 'barcode', header: 'Barcode', render: (p) => <span className="font-mono text-xs">{p.barcode || '—'}</span> },
    { key: 'costPrice', header: 'Cost', sortable: true, align: 'right', render: (p) => money(p.costPrice) },
    { key: 'sellingPrice', header: 'Price', sortable: true, align: 'right', render: (p) => <span className="font-medium">{money(p.sellingPrice)}</span> },
    {
      key: 'totalStock',
      header: 'Stock',
      sortable: true,
      align: 'right',
      render: (p) => {
        const s = stockStatus(p);
        return <Badge tone={s.tone}>{formatNumber(p.totalStock, 2)} {p.unit}</Badge>;
      },
    },
    { key: 'tracking', header: 'Tracking', render: (p) => <TrackingBadges product={p} /> },
    { key: 'status', header: 'Status', sortable: true, render: (p) => <StatusBadge status={p.status} /> },
    { key: '_a', header: '', render: (p) => <RowActions items={actions(p)} /> },
  ];

  const exportCsv = () =>
    exportToCsv('products', table.all, [
      { label: 'Name', key: 'name' }, { label: 'SKU', key: 'sku' }, { label: 'Barcode', key: 'barcode' }, { label: 'Category', key: 'categoryName' }, { label: 'Brand', key: 'brandName' },
      { label: 'Unit', key: 'unit' }, { label: 'Cost price', key: 'costPrice' }, { label: 'Selling price', key: 'sellingPrice' }, { label: 'Tax rate', value: (p) => p.taxRate ?? 'default' },
      { label: 'Stock', key: 'totalStock' }, { label: 'Min stock', key: 'minStock' }, { label: 'Status', key: 'status' },
    ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Products"
        description={`${data.length} products in your catalog`}
        actions={
          <>
            <Button variant="secondary" icon={Download} onClick={exportCsv} disabled={!table.total}>Export</Button>
            <Button variant="secondary" icon={Printer} onClick={() => printElement('product-print', 'Product list')} disabled={!table.total}>Print</Button>
            {canManage && <Button icon={Plus} onClick={() => navigate('/app/products/new')}>Add product</Button>}
          </>
        }
      />
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Search name, SKU, barcode…" className="w-full lg:max-w-xs" />
          <div className="flex flex-1 flex-wrap gap-2">
            <select value={table.filters.categoryId || 'all'} onChange={(e) => table.setFilter('categoryId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Category">
              <option value="all">All categories</option>
              {categoryOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select value={table.filters.brandId || 'all'} onChange={(e) => table.setFilter('brandId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Brand">
              <option value="all">All brands</option>
              {brandOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
            <select value={stockFilter} onChange={(e) => { setStockFilter(e.target.value); table.setPage(1); }} className="input h-10 w-auto pr-8" aria-label="Stock">
              <option value="all">All stock levels</option>
              <option>In stock</option>
              <option>Low stock</option>
              <option>Out of stock</option>
            </select>
            <select value={table.filters.status || 'all'} onChange={(e) => table.setFilter('status', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="archived">Archived</option>
            </select>
            {(table.hasActiveFilters || stockFilter !== 'all') && <Button variant="ghost" size="sm" icon={FilterX} onClick={() => { table.resetFilters(); setStockFilter('all'); }}>Reset</Button>}
          </div>
          <div className="flex items-center gap-2">
            {view === 'grid' && (
              <select
                value={table.sortBy || 'name'}
                onChange={(e) => table.toggleSort(e.target.value)}
                className="input h-10 w-auto pr-8"
                aria-label="Sort by"
              >
                <option value="name">Sort: Name</option>
                <option value="sellingPrice">Sort: Price</option>
                <option value="totalStock">Sort: Stock</option>
                <option value="createdAt">Sort: Newest</option>
              </select>
            )}
            <div className="flex rounded-lg border border-slate-300 p-0.5 dark:border-slate-700">
              <button type="button" onClick={() => setViewMode('table')} className={cn('rounded-md p-1.5', view === 'table' ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white' : 'text-slate-400')} aria-label="Table view"><List className="h-4 w-4" /></button>
              <button type="button" onClick={() => setViewMode('grid')} className={cn('rounded-md p-1.5', view === 'grid' ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-white' : 'text-slate-400')} aria-label="Grid view"><LayoutGrid className="h-4 w-4" /></button>
            </div>
          </div>
        </TableToolbar>
        {canManage && (
          <BulkBar count={table.selected.length} onClear={table.clearSelection}>
            <Button size="xs" variant="secondary" icon={CheckCircle2} onClick={() => bulkUpdate.mutate({ ids: table.selected, patch: { status: 'active' } })}>Activate</Button>
            <Button size="xs" variant="secondary" icon={XCircle} onClick={() => bulkUpdate.mutate({ ids: table.selected, patch: { status: 'inactive' } })}>Deactivate</Button>
            <Button size="xs" variant="secondary" icon={Barcode} onClick={() => navigate(`/app/barcodes?products=${table.selected.join(',')}`)}>Print labels</Button>
            <Button size="xs" variant="danger" icon={Trash2} onClick={() => confirm({ title: `Delete ${table.selected.length} products?`, message: 'Products with sales history will be archived instead.', confirmText: 'Delete', onConfirm: () => bulkRemove.mutateAsync(table.selected) })}>Delete</Button>
          </BulkBar>
        )}
        <div id="product-print">
          {view === 'table' ? (
            <DataTable columns={columns} table={table} loading={isLoading} error={error} onRetry={refetch} selectable={canManage} onRowClick={(p) => navigate(`/app/products/${p.id}`)} empty={<EmptyProducts canManage={canManage} onAdd={() => navigate('/app/products/new')} />} />
          ) : isLoading ? (
            <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">{Array.from({ length: 10 }).map((_, i) => <Skeleton key={i} className="h-64" />)}</div>
          ) : error ? (
            <ErrorState error={error} onRetry={refetch} />
          ) : !table.rows.length ? (
            <EmptyProducts canManage={canManage} onAdd={() => navigate('/app/products/new')} />
          ) : (
            <>
              <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-5">
                {table.rows.map((p) => {
                  const s = stockStatus(p);
                  return (
                    <div key={p.id} onClick={() => navigate(`/app/products/${p.id}`)} className={cn('group relative cursor-pointer overflow-hidden rounded-xl border bg-white transition hover:shadow-md dark:bg-slate-900', table.selected.includes(p.id) && 'ring-2 ring-brand-500')}>
                      {canManage && (
                        <input type="checkbox" onClick={(e) => e.stopPropagation()} checked={table.selected.includes(p.id)} onChange={() => table.toggleSelect(p.id)} className="absolute top-3 left-3 z-10 h-4 w-4 accent-brand-600" aria-label="Select" />
                      )}
                      <div className="absolute top-2 right-2 z-10" onClick={(e) => e.stopPropagation()}><RowActions items={actions(p)} /></div>
                      <ProductThumb product={p} size="lg" />
                      <div className="space-y-1.5 p-3">
                        <p className="line-clamp-2 min-h-10 text-sm font-medium text-slate-900 dark:text-white">{p.name}</p>
                        <p className="font-mono text-xs text-slate-500">{p.sku}</p>
                        <div className="flex items-center justify-between pt-1">
                          <span className="font-semibold">{money(p.sellingPrice)}</span>
                          <Badge tone={s.tone}>{formatNumber(p.totalStock, 2)} {p.unit}</Badge>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <Pagination table={table} />
            </>
          )}
        </div>
      </Card>
    </div>
  );
}

function EmptyProducts({ canManage, onAdd }) {
  return <EmptyState icon={Package} title="No products found" description="Try different filters or add your first product." action={canManage && <Button size="sm" icon={Plus} onClick={onAdd}>Add product</Button>} />;
}

import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Barcode, Boxes, Pencil, SlidersHorizontal, Trash2, Hash, CalendarClock, History } from 'lucide-react';
import { productHooks, useBatches, useMovements, useSerials } from '@/hooks/useData';
import { useLookups, useMoney, useTaxRate } from '@/hooks/useLookups';
import { usePermission } from '@/store/authStore';
import { Badge, Card, CardHeader, ErrorState, InfoList, PageHeader, PageSkeleton, StatCard, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { BarcodeSvg } from '@/components/common/BarcodeSvg';
import { DataTable } from '@/components/tables/DataTable';
import { confirm } from '@/components/modals/ConfirmDialog';
import { useTableState } from '@/hooks/useTableState';
import { StockAdjustModal } from '@/features/inventory/StockAdjustModal';
import { ExpiryBadge } from '@/features/inventory/inventoryUi';
import { MOVEMENT_TYPES } from '@/utils/constants';
import { formatDate, formatDateTime, formatNumber } from '@/utils/helpers';
import { stockStatus, totalStock } from '@/utils/pos';
import { ProductThumb, TrackingBadges } from './productUi';

export default function ProductDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const money = useMoney();
  const taxRate = useTaxRate();
  const canManage = usePermission('products.manage');
  const canAdjust = usePermission('inventory.manage');
  const { categoryMap, brandMap, branches } = useLookups();
  const { data: p, isLoading, error, refetch } = productHooks.useGet(id);
  const { data: serials = [] } = useSerials();
  const { data: batches = [] } = useBatches();
  const { data: movements = [] } = useMovements();
  const remove = productHooks.useRemove({ onSuccess: () => navigate('/app/products'), success: (r) => (r.archived ? 'Product archived (has sales history)' : 'Product deleted') });
  const [tab, setTab] = useState('stock');
  const [adjustOpen, setAdjustOpen] = useState(false);
  const [img, setImg] = useState(0);

  const pSerials = useMemo(() => serials.filter((s) => s.productId === id), [serials, id]);
  const pBatches = useMemo(() => batches.filter((b) => b.productId === id && (b.qty > 0 || b.writtenOff)), [batches, id]);
  const pMoves = useMemo(() => movements.filter((m) => m.productId === id), [movements, id]);
  const serialTable = useTableState(pSerials, { searchKeys: ['serial', 'imei'], initialSort: 'status' });
  const moveTable = useTableState(pMoves, { searchKeys: ['reference', 'note'] });
  const batchTable = useTableState(pBatches, { initialSort: 'expiryDate' });

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const s = stockStatus(p);
  const branchName = (bid) => branches.find((b) => b.id === bid)?.name || bid;

  const tabs = [
    { value: 'stock', label: 'Stock by branch', icon: Boxes },
    p.trackSerial && { value: 'serials', label: 'Serial numbers', icon: Hash, count: pSerials.filter((x) => x.status === 'in_stock').length },
    p.trackBatch && { value: 'batches', label: 'Batches', icon: CalendarClock, count: pBatches.filter((b) => b.qty > 0).length },
    { value: 'history', label: 'Stock history', icon: History, count: pMoves.length },
  ].filter(Boolean);

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/products" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Products</Link>}
        title={p.name}
        description={<span className="font-mono">{p.sku}</span>}
        actions={
          <>
            <Button variant="secondary" icon={Barcode} onClick={() => navigate(`/app/barcodes?products=${p.id}`)}>Print label</Button>
            {canAdjust && <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setAdjustOpen(true)}>Adjust stock</Button>}
            {canManage && <Button variant="secondary" icon={Trash2} onClick={() => confirm({ title: 'Delete product?', message: 'Products with sales history are archived instead.', confirmText: 'Delete', onConfirm: () => remove.mutateAsync(p.id) })}>Delete</Button>}
            {canManage && <Button icon={Pencil} onClick={() => navigate(`/app/products/${p.id}/edit`)}>Edit</Button>}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden">
          <ProductThumb product={{ images: p.images?.length ? [p.images[img]] : [] }} size="lg" />
          {p.images?.length > 1 && (
            <div className="flex gap-2 border-t p-3">
              {p.images.map((src, i) => (
                <button key={i} type="button" onClick={() => setImg(i)} className={`h-12 w-12 overflow-hidden rounded-md border ${i === img ? 'ring-2 ring-brand-500' : ''}`}><img src={src} alt="" className="h-full w-full object-cover" /></button>
              ))}
            </div>
          )}
          <div className="flex justify-center border-t bg-white p-4"><BarcodeSvg value={p.barcode} format={/^\d{13}$/.test(p.barcode) ? 'EAN13' : 'CODE128'} height={48} /></div>
        </Card>
        <div className="space-y-6 lg:col-span-2">
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatCard label="Selling price" value={money(p.sellingPrice)} hint={`Tax ${taxRate(p)}%`} />
            <StatCard label="Cost price" value={money(p.costPrice)} hint={p.sellingPrice ? `Margin ${formatNumber(((p.sellingPrice - p.costPrice) / p.sellingPrice) * 100, 1)}%` : undefined} />
            <StatCard label="Total stock" value={`${formatNumber(totalStock(p), 2)} ${p.unit}`} hint={`Min ${p.minStock}`} tone={s.tone === 'green' ? 'green' : s.tone === 'amber' ? 'amber' : 'red'} />
            <StatCard label="Stock value" value={money(totalStock(p) * p.costPrice)} hint="at cost" tone="slate" />
          </div>
          <Card>
            <CardHeader title="Product information" action={<StatusBadge status={p.status} />} />
            <div className="space-y-4 p-5">
              <InfoList
                cols={3}
                items={[
                  { label: 'Category', value: [categoryMap[p.categoryId]?.name, categoryMap[p.subcategoryId]?.name].filter(Boolean).join(' › ') || '—' },
                  { label: 'Brand', value: brandMap[p.brandId]?.name || '—' },
                  { label: 'Barcode', value: <span className="font-mono">{p.barcode || '—'}</span> },
                  { label: 'Unit', value: p.unit },
                  { label: 'Warranty', value: p.warrantyMonths ? `${p.warrantyMonths} months` : '—' },
                  { label: 'Shelf life', value: p.shelfLifeDays ? `${p.shelfLifeDays} days` : '—' },
                  { label: 'Tracking', value: <TrackingBadges product={p} /> },
                  { label: 'Created', value: formatDate(p.createdAt) },
                  { label: 'Updated', value: formatDate(p.updatedAt) },
                ]}
              />
              {p.description && <p className="border-t pt-4 text-sm text-slate-600 dark:text-slate-300">{p.description}</p>}
              {p.variations?.length > 0 && (
                <div className="border-t pt-4">
                  <p className="mb-2 text-xs font-semibold tracking-wide text-slate-500 uppercase">Variations</p>
                  <div className="flex flex-wrap gap-2">
                    {p.variations.map((v) => (
                      <Badge key={v.id} tone="indigo">{v.name} · <span className="font-mono">{v.sku}</span>{v.priceAdjustment ? ` · ${v.priceAdjustment > 0 ? '+' : ''}${money(v.priceAdjustment)}` : ''}</Badge>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="px-4 pt-2"><Tabs value={tab} onChange={setTab} tabs={tabs} /></div>
        {tab === 'stock' && (
          <DataTable
            rows={branches.map((b) => ({ id: b.id, name: b.name, qty: Number(p.stock?.[b.id] || 0), status: b.status }))}
            columns={[
              { key: 'name', header: 'Branch', render: (r) => <span className="font-medium">{r.name}</span> },
              { key: 'qty', header: 'On hand', align: 'right', render: (r) => `${formatNumber(r.qty, 2)} ${p.unit}` },
              { key: 'value', header: 'Value (cost)', align: 'right', render: (r) => money(r.qty * p.costPrice) },
              { key: 'level', header: 'Level', render: (r) => { const st = stockStatus(p, r.id); return <Badge tone={st.tone}>{st.label}</Badge>; } },
            ]}
          />
        )}
        {tab === 'serials' && (
          <DataTable
            table={serialTable}
            columns={[
              { key: 'serial', header: 'Serial', sortable: true, render: (r) => <span className="font-mono text-xs">{r.serial}</span> },
              { key: 'imei', header: 'IMEI', render: (r) => <span className="font-mono text-xs">{r.imei || '—'}</span> },
              { key: 'branchId', header: 'Branch', render: (r) => branchName(r.branchId) },
              { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
              { key: 'soldAt', header: 'Sold', render: (r) => (r.soldAt ? formatDate(r.soldAt) : '—') },
              { key: 'warrantyExpiry', header: 'Warranty until', render: (r) => (r.warrantyExpiry ? formatDate(r.warrantyExpiry) : r.warrantyMonths ? `${r.warrantyMonths} mo (on sale)` : '—') },
              { key: 'saleId', header: 'Invoice', render: (r) => (r.saleId ? <Link onClick={(e) => e.stopPropagation()} to={`/app/sales/${r.saleId}`} className="text-brand-600 hover:underline">View</Link> : '—') },
            ]}
          />
        )}
        {tab === 'batches' && (
          <DataTable
            table={batchTable}
            columns={[
              { key: 'batchNo', header: 'Batch', render: (r) => <span className="font-mono text-xs">{r.batchNo}</span> },
              { key: 'branchId', header: 'Branch', render: (r) => branchName(r.branchId) },
              { key: 'receivedAt', header: 'Received', render: (r) => formatDate(r.receivedAt) },
              { key: 'expiryDate', header: 'Expiry', sortable: true, render: (r) => <ExpiryBadge date={r.expiryDate} /> },
              { key: 'qty', header: 'Remaining', align: 'right', render: (r) => `${formatNumber(r.qty, 3)} / ${formatNumber(r.initialQty, 3)} ${p.unit}` },
            ]}
          />
        )}
        {tab === 'history' && (
          <DataTable
            table={moveTable}
            columns={[
              { key: 'createdAt', header: 'Date', render: (r) => formatDateTime(r.createdAt) },
              { key: 'type', header: 'Type', render: (r) => <Badge tone={r.qty >= 0 ? 'green' : 'red'}>{MOVEMENT_TYPES[r.type] || r.type}</Badge> },
              { key: 'branchId', header: 'Branch', render: (r) => branchName(r.branchId) },
              { key: 'qty', header: 'Qty', align: 'right', render: (r) => <span className={r.qty >= 0 ? 'text-emerald-600' : 'text-red-600'}>{r.qty > 0 ? '+' : ''}{formatNumber(r.qty, 3)}</span> },
              { key: 'reference', header: 'Reference', render: (r) => <span className="font-mono text-xs">{r.reference}</span> },
              { key: 'note', header: 'Note', render: (r) => r.note || '—' },
              { key: 'userName', header: 'By' },
            ]}
          />
        )}
      </Card>
      <StockAdjustModal open={adjustOpen} onClose={() => setAdjustOpen(false)} productId={p.id} />
    </div>
  );
}

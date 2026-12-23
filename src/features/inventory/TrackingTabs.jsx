import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Trash2, Pencil, Download } from 'lucide-react';
import { productHooks, useBatches, useSales, useSerials, useTransfers, useUpdateFulfillment, useUpdateSerial, useWriteOffBatch, useSettings } from '@/hooks/useData';
import { useLookups } from '@/hooks/useLookups';
import { usePermission } from '@/store/authStore';
import { Badge, Card, CardHeader, SearchInput, StatCard, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { RowActions } from '@/components/common/RowActions';
import { DataTable, TableToolbar } from '@/components/tables/DataTable';
import { Modal } from '@/components/modals/Modal';
import { confirm } from '@/components/modals/ConfirmDialog';
import { Input, Select, Textarea } from '@/components/forms/fields';
import { useTableState } from '@/hooks/useTableState';
import { DELIVERY_STATUSES, INSTALLATION_STATUSES } from '@/utils/constants';
import { exportToCsv, formatDate, formatDateTime, formatNumber, titleCase } from '@/utils/helpers';
import { daysToExpiry, ExpiryBadge } from './inventoryUi';

const useProductMap = () => {
  const { data = [] } = productHooks.useList();
  return useMemo(() => Object.fromEntries(data.map((p) => [p.id, p])), [data]);
};

/* -------------------- Transfers -------------------- */
export function TransfersTab({ onNew }) {
  const { branchMap } = useLookups();
  const { data = [], isLoading } = useTransfers();
  const table = useTableState(data, { searchKeys: ['reference', 'note', 'createdBy'] });
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Stock transfers" subtitle="Inter-branch stock movements" action={onNew && <Button size="sm" icon={Plus} onClick={onNew}>New transfer</Button>} />
      <TableToolbar><SearchInput value={table.search} onChange={table.setSearch} className="w-full lg:max-w-xs" /></TableToolbar>
      <DataTable
        table={table}
        loading={isLoading}
        columns={[
          { key: 'reference', header: 'Reference', render: (t) => <span className="font-mono text-xs font-medium">{t.reference}</span> },
          { key: 'createdAt', header: 'Date', render: (t) => formatDateTime(t.createdAt) },
          { key: 'route', header: 'Route', render: (t) => <span>{branchMap[t.fromBranchId]?.name} → {branchMap[t.toBranchId]?.name}</span> },
          { key: 'items', header: 'Items', render: (t) => <span className="line-clamp-2 text-xs">{t.items.map((i) => `${i.name} × ${formatNumber(i.qty, 3)}`).join(', ')}</span> },
          { key: 'createdBy', header: 'By' },
          { key: 'status', header: 'Status', render: (t) => <StatusBadge status={t.status} /> },
        ]}
      />
    </Card>
  );
}

/* -------------------- Batches (FIFO / FEFO) -------------------- */
export function BatchesTab() {
  const pmap = useProductMap();
  const { branchMap, branchOptions } = useLookups();
  const { data = [], isLoading } = useBatches();
  const { data: settings } = useSettings();
  const warn = settings?.notifications?.expiryWarningDays ?? 7;
  const canManage = usePermission('inventory.manage');
  const writeOff = useWriteOffBatch();
  const [view, setView] = useState('fefo');
  const rows = useMemo(
    () =>
      data
        .filter((b) => b.qty > 0)
        .map((b) => {
          const d = daysToExpiry(b.expiryDate);
          return { ...b, productName: pmap[b.productId]?.name || '—', unit: pmap[b.productId]?.unit, days: d ?? 99999, state: d === null ? 'No expiry' : d < 0 ? 'Expired' : d <= warn ? 'Expiring soon' : 'Fresh' };
        }),
    [data, pmap, warn],
  );
  // FEFO ordering = by expiry; FIFO = by received date. Rank 1 is sold next.
  const ranked = useMemo(() => {
    const sorted = [...rows].sort((a, b) => (view === 'fefo' ? (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999') : (a.receivedAt || '').localeCompare(b.receivedAt || '')));
    const seen = {};
    return sorted.map((b) => {
      const k = `${b.productId}|${b.branchId}`;
      seen[k] = (seen[k] || 0) + 1;
      return { ...b, pick: seen[k] };
    });
  }, [rows, view]);
  const table = useTableState(ranked, { searchKeys: ['productName', 'batchNo'], pageSize: 20 });
  const count = (s) => rows.filter((r) => r.state === s).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Active batches" value={rows.length} />
        <StatCard label="Expired" value={count('Expired')} tone="red" />
        <StatCard label={`Expiring ≤${warn} days`} value={count('Expiring soon')} tone="amber" />
        <StatCard label="Fresh" value={count('Fresh')} tone="green" />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Product or batch no." className="w-full lg:max-w-xs" />
          <select value={table.filters.state || 'all'} onChange={(e) => table.setFilter('state', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Expiry state">
            <option value="all">All batches</option><option>Expired</option><option>Expiring soon</option><option>Fresh</option><option>No expiry</option>
          </select>
          <select value={table.filters.branchId || 'all'} onChange={(e) => table.setFilter('branchId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Branch">
            <option value="all">All branches</option>
            {branchOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="flex-1" />
          <div className="flex rounded-lg border p-0.5 text-sm">
            {[['fefo', 'FEFO (expiry first)'], ['fifo', 'FIFO (oldest first)']].map(([k, l]) => (
              <button key={k} type="button" onClick={() => setView(k)} className={`rounded-md px-3 py-1.5 font-medium ${view === k ? 'bg-brand-600 text-white' : 'text-slate-600 dark:text-slate-300'}`}>{l}</button>
            ))}
          </div>
        </TableToolbar>
        <p className="border-b bg-slate-50 px-4 py-2 text-xs text-slate-500 dark:bg-slate-900">“Pick order” shows which batch the POS will sell first for each product &amp; branch. Checkout always allocates by FEFO, falling back to FIFO when there is no expiry date.</p>
        <DataTable
          table={table}
          loading={isLoading}
          rowClassName={(b) => (b.state === 'Expired' ? 'bg-red-50/50 dark:bg-red-500/5' : '')}
          columns={[
            { key: 'pick', header: 'Pick order', render: (b) => <Badge tone={b.pick === 1 ? 'indigo' : 'gray'}>#{b.pick}</Badge> },
            { key: 'productName', header: 'Product', render: (b) => <Link to={`/app/products/${b.productId}`} className="font-medium hover:text-brand-600">{b.productName}</Link> },
            { key: 'batchNo', header: 'Batch', render: (b) => <span className="font-mono text-xs">{b.batchNo}</span> },
            { key: 'branchId', header: 'Branch', render: (b) => branchMap[b.branchId]?.name },
            { key: 'receivedAt', header: 'Received', render: (b) => formatDate(b.receivedAt) },
            { key: 'expiryDate', header: 'Expiry', render: (b) => <ExpiryBadge date={b.expiryDate} warnDays={warn} /> },
            { key: 'qty', header: 'Qty left', align: 'right', render: (b) => `${formatNumber(b.qty, 3)} ${b.unit}` },
            {
              key: '_a',
              header: '',
              render: (b) => canManage && <RowActions items={[{ label: 'Write off batch', icon: Trash2, danger: true, onClick: () => confirm({ title: `Write off batch ${b.batchNo}?`, message: `${formatNumber(b.qty, 3)} ${b.unit} of ${b.productName} will be removed from stock.`, confirmText: 'Write off', onConfirm: () => writeOff.mutateAsync({ id: b.id, reason: b.state === 'Expired' ? 'Expired' : 'Damaged / spoiled' }) }) }]} />,
            },
          ]}
        />
      </Card>
    </div>
  );
}

/* -------------------- Serials / IMEI / warranty -------------------- */
export function SerialsTab() {
  const pmap = useProductMap();
  const { branchMap, branchOptions } = useLookups();
  const { data = [], isLoading } = useSerials();
  const canManage = usePermission('inventory.manage');
  const updateSerial = useUpdateSerial();
  const rows = useMemo(
    () =>
      data.map((s) => {
        const d = s.warrantyExpiry ? daysToExpiry(s.warrantyExpiry) : null;
        return { ...s, productName: pmap[s.productId]?.name || '—', warranty: s.status !== 'sold' ? 'Not started' : d === null ? 'None' : d < 0 ? 'Expired' : d <= 30 ? 'Ending soon' : 'Active' };
      }),
    [data, pmap],
  );
  const table = useTableState(rows, { searchKeys: ['serial', 'imei', 'productName'], initialSort: 'productName', pageSize: 20 });
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="In stock" value={rows.filter((r) => r.status === 'in_stock').length} tone="green" />
        <StatCard label="Sold" value={rows.filter((r) => r.status === 'sold').length} tone="blue" />
        <StatCard label="Under warranty" value={rows.filter((r) => r.warranty === 'Active' || r.warranty === 'Ending soon').length} tone="indigo" />
        <StatCard label="Defective / written off" value={rows.filter((r) => ['defective', 'written_off'].includes(r.status)).length} tone="red" />
      </div>
      <Card className="overflow-hidden">
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Serial, IMEI or product" className="w-full lg:max-w-xs" />
          <select value={table.filters.status || 'all'} onChange={(e) => table.setFilter('status', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
            <option value="all">All statuses</option>
            {['in_stock', 'sold', 'defective', 'written_off'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
          <select value={table.filters.warranty || 'all'} onChange={(e) => table.setFilter('warranty', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Warranty">
            <option value="all">Any warranty</option><option>Active</option><option>Ending soon</option><option>Expired</option><option>Not started</option>
          </select>
          <select value={table.filters.branchId || 'all'} onChange={(e) => table.setFilter('branchId', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Branch">
            <option value="all">All branches</option>
            {branchOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="flex-1" />
          <Button size="sm" variant="secondary" icon={Download} onClick={() => exportToCsv('serial-numbers', table.all, [{ label: 'Product', key: 'productName' }, { label: 'Serial', key: 'serial' }, { label: 'IMEI', key: 'imei' }, { label: 'Status', key: 'status' }, { label: 'Branch', value: (s) => branchMap[s.branchId]?.name }, { label: 'Sold', value: (s) => formatDate(s.soldAt) }, { label: 'Warranty expiry', value: (s) => formatDate(s.warrantyExpiry) }])}>CSV</Button>
        </TableToolbar>
        <DataTable
          table={table}
          loading={isLoading}
          columns={[
            { key: 'productName', header: 'Product', sortable: true, render: (s) => <span className="font-medium">{s.productName}</span> },
            { key: 'serial', header: 'Serial no.', render: (s) => <span className="font-mono text-xs">{s.serial}</span> },
            { key: 'imei', header: 'IMEI', render: (s) => <span className="font-mono text-xs">{s.imei || '—'}</span> },
            { key: 'branchId', header: 'Branch', render: (s) => branchMap[s.branchId]?.name },
            { key: 'status', header: 'Status', sortable: true, render: (s) => <StatusBadge status={s.status} /> },
            { key: 'soldAt', header: 'Sold', render: (s) => (s.soldAt ? formatDate(s.soldAt) : '—') },
            { key: 'warrantyExpiry', header: 'Warranty', render: (s) => (s.warrantyExpiry ? <span className="flex items-center gap-2">{formatDate(s.warrantyExpiry)}<Badge tone={s.warranty === 'Expired' ? 'red' : s.warranty === 'Ending soon' ? 'amber' : 'green'}>{s.warranty}</Badge></span> : <span className="text-xs text-slate-400">{s.warrantyMonths ? `${s.warrantyMonths} mo from sale` : '—'}</span>) },
            { key: 'saleId', header: 'Invoice', render: (s) => (s.saleId ? <Link to={`/app/sales/${s.saleId}`} className="text-brand-600 hover:underline">View</Link> : '—') },
            {
              key: '_a',
              header: '',
              render: (s) =>
                canManage && (
                  <RowActions
                    items={[
                      s.status === 'in_stock' && { label: 'Mark defective', onClick: () => updateSerial.mutate({ id: s.id, data: { status: 'defective' } }) },
                      s.status === 'defective' && { label: 'Return to stock', onClick: () => updateSerial.mutate({ id: s.id, data: { status: 'in_stock' } }) },
                    ].filter(Boolean)}
                  />
                ),
            },
          ]}
        />
      </Card>
    </div>
  );
}

/* -------------------- Appliances: delivery & installation -------------------- */
export function FulfilmentTab() {
  const { data: sales = [], isLoading } = useSales();
  const [view, setView] = useState('delivery');
  const [editing, setEditing] = useState(null);
  const rows = useMemo(() => sales.filter((s) => (view === 'delivery' ? s.delivery : s.installation)).map((s) => ({ ...s, fstatus: (view === 'delivery' ? s.delivery : s.installation).status })), [sales, view]);
  const table = useTableState(rows, { searchKeys: ['invoiceNo', 'customerName'] });
  const statuses = view === 'delivery' ? DELIVERY_STATUSES : INSTALLATION_STATUSES;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {statuses.map((s) => <StatCard key={s} label={titleCase(s)} value={rows.filter((r) => r.fstatus === s).length} tone={s === 'delivered' || s === 'completed' ? 'green' : s === 'pending' ? 'amber' : 'blue'} />)}
      </div>
      <Card className="overflow-hidden">
        <div className="px-4 pt-2"><Tabs value={view} onChange={setView} tabs={[{ value: 'delivery', label: 'Deliveries' }, { value: 'installation', label: 'Installation records' }]} /></div>
        <TableToolbar>
          <SearchInput value={table.search} onChange={table.setSearch} placeholder="Invoice or customer" className="w-full lg:max-w-xs" />
          <select value={table.filters.fstatus || 'all'} onChange={(e) => table.setFilter('fstatus', e.target.value)} className="input h-10 w-auto pr-8" aria-label="Status">
            <option value="all">All statuses</option>
            {statuses.map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
          </select>
        </TableToolbar>
        <DataTable
          table={table}
          loading={isLoading}
          columns={[
            { key: 'invoiceNo', header: 'Invoice', render: (s) => <Link to={`/app/sales/${s.id}`} className="font-medium text-brand-600">{s.invoiceNo}</Link> },
            { key: 'createdAt', header: 'Sold', render: (s) => formatDate(s.createdAt) },
            { key: 'customerName', header: 'Customer' },
            { key: 'items', header: 'Items', render: (s) => <span className="line-clamp-1 text-xs">{s.items.map((i) => i.name).join(', ')}</span> },
            view === 'delivery'
              ? { key: 'addr', header: 'Address', render: (s) => <span className="line-clamp-1">{s.delivery.address || '—'}</span> }
              : { key: 'tech', header: 'Technician', render: (s) => s.installation.technician || '—' },
            { key: 'sched', header: 'Scheduled', render: (s) => formatDate((view === 'delivery' ? s.delivery : s.installation).scheduledAt) },
            { key: 'fstatus', header: 'Status', render: (s) => <StatusBadge status={s.fstatus} /> },
            { key: '_a', header: '', render: (s) => <Button size="xs" variant="secondary" icon={Pencil} onClick={(e) => { e.stopPropagation(); setEditing(s); }}>Update</Button> },
          ]}
        />
      </Card>
      <FulfilmentModal sale={editing} kind={view} onClose={() => setEditing(null)} />
    </div>
  );
}

export function FulfilmentModal({ sale, kind, onClose }) {
  const update = useUpdateFulfillment();
  const rec = sale ? (kind === 'delivery' ? sale.delivery : sale.installation) : null;
  const [form, setForm] = useState({});
  const key = sale ? `${sale.id}-${kind}` : '';
  const [loadedKey, setLoadedKey] = useState('');
  if (sale && loadedKey !== key) {
    setLoadedKey(key);
    setForm({ status: rec?.status || 'pending', scheduledAt: rec?.scheduledAt?.slice(0, 10) || '', address: rec?.address || '', technician: rec?.technician || '', notes: rec?.notes || '' });
  }
  const save = async () => {
    const data = { ...form, scheduledAt: form.scheduledAt ? new Date(`${form.scheduledAt}T10:00:00`).toISOString() : null };
    await update.mutateAsync({ id: sale.id, data: kind === 'delivery' ? { delivery: data } : { installation: data } });
    onClose();
  };
  return (
    <Modal open={!!sale} onClose={onClose} size="sm" title={kind === 'delivery' ? 'Update delivery' : 'Update installation'} description={sale?.invoiceNo} footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button onClick={save} loading={update.isPending}>Save</Button></>}>
      <div className="space-y-4">
        <Select label="Status" value={form.status || ''} onChange={(e) => setForm({ ...form, status: e.target.value })} options={(kind === 'delivery' ? DELIVERY_STATUSES : INSTALLATION_STATUSES).map((s) => ({ value: s, label: titleCase(s) }))} />
        <Input label="Scheduled date" type="date" value={form.scheduledAt || ''} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} />
        {kind === 'delivery' ? <Textarea label="Delivery address" rows={2} value={form.address || ''} onChange={(e) => setForm({ ...form, address: e.target.value })} /> : <Input label="Technician" value={form.technician || ''} onChange={(e) => setForm({ ...form, technician: e.target.value })} />}
        <Textarea label="Notes" rows={2} value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
      </div>
    </Modal>
  );
}

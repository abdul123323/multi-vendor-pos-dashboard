import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeftRight, Boxes, CalendarClock, DollarSign, Hash, History, LayoutDashboard, PackageMinus, PackagePlus, SlidersHorizontal, Truck, Package } from 'lucide-react';
import { productHooks, useBatches, useMovements, useSerials } from '@/hooks/useData';
import { useBusinessType, useLookups, useMoney } from '@/hooks/useLookups';
import { usePermission } from '@/store/authStore';
import { Badge, Card, CardHeader, PageHeader, StatCard, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { BarsChart } from '@/components/charts';
import { StockAdjustModal } from './StockAdjustModal';
import { TransferModal } from './TransferModal';
import { StockTab, LowStockTab, MovementsTab, ValuationTab } from './StockTabs';
import { TransfersTab, BatchesTab, SerialsTab, FulfilmentTab } from './TrackingTabs';
import { daysToExpiry } from './inventoryUi';
import { MOVEMENT_TYPES } from '@/utils/constants';
import { formatDateTime, formatNumber, sum } from '@/utils/helpers';
import { totalStock } from '@/utils/pos';

export default function InventoryPage() {
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') || 'overview';
  const setTab = (t) => setParams({ tab: t });
  const type = useBusinessType();
  const canManage = usePermission('inventory.manage');
  const { data: products = [] } = productHooks.useList();
  const { data: batches = [] } = useBatches();
  const { data: serials = [] } = useSerials();
  const [modal, setModal] = useState(null); // { kind, direction } | 'transfer'

  const hasBatch = products.some((p) => p.trackBatch) || type === 'grocery';
  const hasSerial = products.some((p) => p.trackSerial) || ['electronics', 'appliances'].includes(type);
  const hasFulfil = type === 'appliances' || products.some((p) => p.requiresDelivery || p.requiresInstallation);
  const low = products.filter((p) => p.status === 'active' && totalStock(p) <= p.minStock);

  const tabs = [
    { value: 'overview', label: 'Overview', icon: LayoutDashboard },
    { value: 'stock', label: 'Current stock', icon: Boxes },
    { value: 'low', label: 'Low stock', icon: AlertTriangle, count: low.length },
    { value: 'movements', label: 'Movements', icon: History },
    { value: 'transfers', label: 'Transfers', icon: ArrowLeftRight },
    hasBatch && { value: 'batches', label: 'Batches & expiry', icon: CalendarClock },
    hasSerial && { value: 'serials', label: 'Serials & warranty', icon: Hash },
    hasFulfil && { value: 'fulfilment', label: 'Delivery & installation', icon: Truck },
    { value: 'valuation', label: 'Valuation', icon: DollarSign },
  ].filter(Boolean);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Inventory"
        description="Branch-wise stock, movements, transfers and tracking."
        actions={
          canManage && (
            <>
              <Button variant="secondary" icon={PackagePlus} onClick={() => setModal({ kind: 'stock', direction: 'in' })}>Stock in</Button>
              <Button variant="secondary" icon={PackageMinus} onClick={() => setModal({ kind: 'stock', direction: 'out' })}>Stock out</Button>
              <Button variant="secondary" icon={SlidersHorizontal} onClick={() => setModal({ kind: 'adjustment', direction: 'in' })}>Adjust</Button>
              <Button icon={ArrowLeftRight} onClick={() => setModal('transfer')}>Transfer</Button>
            </>
          )
        }
      />
      <Tabs tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'overview' && <Overview products={products} batches={batches} serials={serials} low={low} onTab={setTab} hasBatch={hasBatch} hasSerial={hasSerial} />}
      {tab === 'stock' && <StockTab />}
      {tab === 'low' && <LowStockTab rows={low} />}
      {tab === 'movements' && <MovementsTab />}
      {tab === 'transfers' && <TransfersTab onNew={canManage ? () => setModal('transfer') : null} />}
      {tab === 'batches' && <BatchesTab />}
      {tab === 'serials' && <SerialsTab />}
      {tab === 'fulfilment' && <FulfilmentTab />}
      {tab === 'valuation' && <ValuationTab />}

      <StockAdjustModal open={!!modal && modal !== 'transfer'} onClose={() => setModal(null)} kind={modal?.kind} direction={modal?.direction} />
      <TransferModal open={modal === 'transfer'} onClose={() => setModal(null)} />
    </div>
  );
}

function Overview({ products, batches, serials, low, onTab, hasBatch, hasSerial }) {
  const money = useMoney();
  const { branches } = useLookups();
  const { data: moves = [] } = useMovements();
  const active = products.filter((p) => p.status !== 'archived');
  const value = sum(active, (p) => totalStock(p) * p.costPrice);
  const retail = sum(active, (p) => totalStock(p) * p.sellingPrice);
  const expiring = batches.filter((b) => b.qty > 0 && b.expiryDate && daysToExpiry(b.expiryDate) <= 7);
  const byBranch = useMemo(() => branches.map((b) => ({ name: b.name, cost: active.reduce((a, p) => a + Number(p.stock?.[b.id] || 0) * p.costPrice, 0) })), [branches, active]);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Products" value={active.length} icon={Package} />
        <StatCard label="Stock value (cost)" value={money(value)} icon={DollarSign} tone="green" hint={`Retail ${money(retail)}`} />
        <StatCard label="Low / out of stock" value={low.length} icon={AlertTriangle} tone={low.length ? 'red' : 'slate'} />
        {hasBatch ? (
          <StatCard label="Batches expiring ≤7d" value={expiring.length} icon={CalendarClock} tone={expiring.length ? 'amber' : 'slate'} />
        ) : hasSerial ? (
          <StatCard label="Serialized units in stock" value={serials.filter((s) => s.status === 'in_stock').length} icon={Hash} tone="blue" />
        ) : (
          <StatCard label="Units on hand" value={formatNumber(sum(active.filter((p) => !p.isWeighted), totalStock))} icon={Boxes} tone="blue" />
        )}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Branch-wise inventory value" subtitle="At cost price" />
          <div className="p-5"><BarsChart data={byBranch} xKey="name" series={[{ key: 'cost', label: 'Value' }]} format={money} height={240} /></div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Latest stock movements" action={<button type="button" onClick={() => onTab('movements')} className="text-sm font-medium text-brand-600 hover:underline">View all</button>} />
          <ul className="divide-y text-sm">
            {moves.slice(0, 7).map((m) => {
              const p = products.find((x) => x.id === m.productId);
              return (
                <li key={m.id} className="flex items-center gap-3 px-5 py-2.5">
                  <Badge tone={m.qty >= 0 ? 'green' : 'red'}>{MOVEMENT_TYPES[m.type] || m.type}</Badge>
                  <span className="min-w-0 flex-1 truncate">{p?.name || 'Product'}<span className="block text-xs text-slate-500">{formatDateTime(m.createdAt)} · {m.reference}</span></span>
                  <span className={m.qty >= 0 ? 'font-medium text-emerald-600' : 'font-medium text-red-600'}>{m.qty > 0 ? '+' : ''}{formatNumber(m.qty, 3)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>
    </div>
  );
}

import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { DollarSign, TrendingUp, Wallet, ShoppingBag, Package, Users, AlertTriangle, MonitorSmartphone } from 'lucide-react';
import { useDashboard } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { useAuthStore, usePermission } from '@/store/authStore';
import { Card, CardHeader, PageHeader, StatCard, StatusBadge, ErrorState, Badge, EmptyState } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable } from '@/components/tables/DataTable';
import { DateRangeFilter, defaultRange } from '@/components/common/DateRangeFilter';
import { TrendChart, BarsChart, DonutChart } from '@/components/charts';
import { BUSINESS_TYPE_LABEL, PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { formatDateTime, formatNumber } from '@/utils/helpers';

export default function DashboardPage() {
  const money = useMoney();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const business = useAuthStore((s) => s.business);
  const canPos = usePermission('pos.use');
  const [range, setRange] = useState(defaultRange('30d'));
  const [branchId, setBranchId] = useState('all');
  const { data, isLoading, error, refetch } = useDashboard({ from: range.from, to: range.to, branchId });
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const d = data || {};
  const k = d.kpis || {};
  const ch = k.change || {};
  const hour = new Date().getHours();

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good ${hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening'}, ${user?.name?.split(' ')[0]}`}
        description={`${business?.name} · ${BUSINESS_TYPE_LABEL[business?.type] || ''}`}
        actions={canPos && <Button icon={MonitorSmartphone} onClick={() => navigate('/pos')}>Open POS</Button>}
      />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <DateRangeFilter value={range} onChange={setRange} presets={['today', '7d', '30d', 'month', '90d']} />
        <select value={branchId} onChange={(e) => setBranchId(e.target.value)} className="input h-9 w-auto pr-8" aria-label="Branch">
          <option value="all">All branches</option>
          {(d.branchPerformance || []).map((b) => <option key={b.branchId} value={b.branchId}>{b.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total sales" value={money(k.totalSales)} icon={DollarSign} change={ch.sales} hint="vs prev." loading={isLoading} />
        <StatCard label="Revenue" value={money(k.totalRevenue)} icon={Wallet} tone="blue" change={ch.revenue} hint="incl. tax" loading={isLoading} />
        <StatCard label="Gross profit" value={money(k.totalProfit)} icon={TrendingUp} tone="green" change={ch.profit} loading={isLoading} />
        <StatCard label="Orders" value={formatNumber(k.totalOrders)} icon={ShoppingBag} tone="amber" change={ch.orders} loading={isLoading} />
        <StatCard label="Products" value={formatNumber(k.totalProducts)} icon={Package} tone="slate" loading={isLoading} />
        <StatCard label="Customers" value={formatNumber(k.totalCustomers)} icon={Users} tone="slate" loading={isLoading} />
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Revenue & profit" subtitle={`Average order ${money(k.avgOrderValue)}`} />
          <div className="p-5">
            <TrendChart loading={isLoading} data={d.series} series={[{ key: 'revenue', label: 'Revenue' }, { key: 'profit', label: 'Gross profit' }]} format={money} height={300} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Payment summary" subtitle="By payment method" />
          <div className="p-5">
            <DonutChart loading={isLoading} data={(d.paymentSummary || []).map((p) => ({ name: PAYMENT_METHOD_LABEL[p.method] || p.method, value: p.amount }))} format={money} />
            <ul className="mt-4 space-y-2 text-sm">
              {(d.paymentSummary || []).map((p) => (
                <li key={p.method} className="flex justify-between">
                  <span className="text-slate-500">{PAYMENT_METHOD_LABEL[p.method] || p.method} <span className="text-xs">({p.count})</span></span>
                  <span className="font-medium">{money(p.amount)}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-3">
        <Card>
          <CardHeader title="Sales overview" subtitle="Orders per day" />
          <div className="p-5">
            <BarsChart loading={isLoading} data={d.series} xKey="label" series={[{ key: 'orders', label: 'Orders' }]} height={240} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Branch performance" />
          <div className="p-5">
            <BarsChart loading={isLoading} data={d.branchPerformance} xKey="name" horizontal series={[{ key: 'revenue', label: 'Revenue' }]} format={money} height={240} />
          </div>
        </Card>
        <Card className="overflow-hidden">
          <CardHeader title="Low stock alerts" action={<Badge tone={d.lowStock?.length ? 'red' : 'green'}>{d.lowStock?.length || 0}</Badge>} />
          {d.lowStock?.length ? (
            <ul className="scrollbar-thin max-h-[280px] divide-y overflow-y-auto">
              {d.lowStock.slice(0, 12).map((p) => (
                <li key={p.id}>
                  <Link to={`/app/products/${p.id}`} className="flex items-center gap-3 px-5 py-2.5 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                    <AlertTriangle className={`h-4 w-4 shrink-0 ${p.stock <= 0 ? 'text-red-500' : 'text-amber-500'}`} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{p.name}</p>
                      <p className="text-xs text-slate-500">{p.sku}</p>
                    </div>
                    <span className={`text-sm font-semibold ${p.stock <= 0 ? 'text-red-600' : 'text-amber-600'}`}>{formatNumber(p.stock, 2)} <span className="text-xs font-normal text-slate-400">/ {p.minStock}</span></span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState title="All stocked up" description="No products below minimum stock." className="py-10" />
          )}
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-5">
        <Card className="overflow-hidden xl:col-span-3">
          <CardHeader title="Recent transactions" action={<Link to="/app/sales" className="text-sm font-medium text-brand-600 hover:underline">View all</Link>} />
          <DataTable
            loading={isLoading}
            rows={d.recentTransactions || []}
            onRowClick={(s) => navigate(`/app/sales/${s.id}`)}
            columns={[
              { key: 'invoiceNo', header: 'Invoice', render: (s) => <span className="font-medium text-brand-600">{s.invoiceNo}</span> },
              { key: 'customerName', header: 'Customer' },
              { key: 'createdAt', header: 'Date', render: (s) => formatDateTime(s.createdAt) },
              { key: 'paymentMethod', header: 'Method', render: (s) => PAYMENT_METHOD_LABEL[s.paymentMethod] },
              { key: 'total', header: 'Total', align: 'right', render: (s) => <span className="font-medium">{money(s.total)}</span> },
              { key: 'status', header: 'Status', render: (s) => <StatusBadge status={s.paymentStatus} /> },
            ]}
          />
        </Card>
        <Card className="overflow-hidden xl:col-span-2">
          <CardHeader title="Top selling products" />
          <DataTable
            loading={isLoading}
            rows={d.topProducts || []}
            onRowClick={(p) => navigate(`/app/products/${p.productId}`)}
            columns={[
              { key: 'name', header: 'Product', render: (p) => <span className="line-clamp-1 font-medium">{p.name}</span> },
              { key: 'qty', header: 'Sold', align: 'right', render: (p) => formatNumber(p.qty, 2) },
              { key: 'revenue', header: 'Revenue', align: 'right', render: (p) => money(p.revenue) },
            ]}
          />
        </Card>
      </div>
    </div>
  );
}

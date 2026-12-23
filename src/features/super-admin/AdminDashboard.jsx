import { Link, useNavigate } from 'react-router-dom';
import { Building2, CheckCircle2, XCircle, Users, Store, DollarSign, Plus } from 'lucide-react';
import { usePlatformStats } from '@/hooks/useData';
import { Card, CardHeader, PageHeader, StatCard, StatusBadge, ErrorState } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable } from '@/components/tables/DataTable';
import { BarsChart, DonutChart } from '@/components/charts';
import { BUSINESS_TYPE_LABEL } from '@/utils/constants';
import { formatDate, formatMoney, formatNumber } from '@/utils/helpers';

export default function AdminDashboard() {
  const { data, isLoading, error, refetch } = usePlatformStats();
  const navigate = useNavigate();
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const s = data || {};

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform overview"
        description="All tenant businesses, users and subscriptions on RetailPro."
        actions={<Button icon={Plus} onClick={() => navigate('/admin/businesses/new')}>Register business</Button>}
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Total businesses" value={formatNumber(s.totalBusinesses)} icon={Building2} loading={isLoading} />
        <StatCard label="Active" value={formatNumber(s.activeBusinesses)} icon={CheckCircle2} tone="green" loading={isLoading} />
        <StatCard label="Inactive" value={formatNumber(s.inactiveBusinesses)} icon={XCircle} tone="red" loading={isLoading} />
        <StatCard label="Total users" value={formatNumber(s.totalUsers)} icon={Users} tone="blue" loading={isLoading} />
        <StatCard label="Total branches" value={formatNumber(s.totalBranches)} icon={Store} tone="amber" loading={isLoading} />
        <StatCard label="Monthly recurring" value={formatMoney(s.mrr)} icon={DollarSign} tone="slate" loading={isLoading} hint="paid plans" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Businesses by type" subtitle="Tenant mix across supported retail verticals" />
          <div className="p-5">
            <DonutChart loading={isLoading} data={(s.byType || []).map((t) => ({ name: BUSINESS_TYPE_LABEL[t.type], value: t.count }))} />
          </div>
        </Card>
        <Card>
          <CardHeader title="Subscription revenue by plan" subtitle="Monthly, excluding trials" action={<Link to="/admin/subscriptions" className="text-sm font-medium text-brand-600 hover:underline">Manage plans</Link>} />
          <div className="p-5">
            <BarsChart loading={isLoading} data={s.byPlan || []} series={[{ key: 'revenue', label: 'Revenue' }]} format={(v) => formatMoney(v)} height={220} />
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader title="Recently registered" action={<Link to="/admin/businesses" className="text-sm font-medium text-brand-600 hover:underline">View all</Link>} />
        <DataTable
          loading={isLoading}
          rows={s.recent || []}
          onRowClick={(r) => navigate(`/admin/businesses/${r.id}`)}
          columns={[
            { key: 'name', header: 'Business', render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
            { key: 'type', header: 'Type', render: (r) => BUSINESS_TYPE_LABEL[r.type] },
            { key: 'ownerName', header: 'Owner' },
            { key: 'subscriptionStatus', header: 'Subscription', render: (r) => <StatusBadge status={r.subscriptionStatus} /> },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'createdAt', header: 'Registered', render: (r) => formatDate(r.createdAt) },
          ]}
        />
      </Card>
    </div>
  );
}

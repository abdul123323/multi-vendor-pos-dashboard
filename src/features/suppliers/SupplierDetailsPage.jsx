import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HandCoins, Pencil, Plus, ShoppingCart, Wallet, Receipt } from 'lucide-react';
import { Card, CardHeader, InfoList, PageHeader, PageSkeleton, ErrorState, StatCard, StatusBadge, Tabs } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable } from '@/components/tables/DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { PaymentModal } from '@/components/modals/PaymentModal';
import { supplierHooks, useSupplierHistory, useSupplierPayment } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { formatDate, formatDateTime, sum } from '@/utils/helpers';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { supplierFields, supplierSchema } from './SuppliersPage';

export default function SupplierDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const money = useMoney();
  const { data: s, isLoading, error, refetch } = supplierHooks.useGet(id);
  const { data: hist, isLoading: hl } = useSupplierHistory(id);
  const [tab, setTab] = useState('purchases');
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const update = supplierHooks.useUpdate({ onSuccess: () => setEditOpen(false) });
  const pay = useSupplierPayment({ onSuccess: () => setPayOpen(false) });
  const purchases = hist?.purchases || [];
  const payments = hist?.payments || [];
  const poTable = useTableState(purchases, {});
  const payTable = useTableState(payments, {});

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;
  const active = purchases.filter((p) => p.status !== 'cancelled' && p.status !== 'draft');

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/suppliers" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Suppliers</Link>}
        title={s.name}
        description={s.contactPerson ? `Contact: ${s.contactPerson}` : undefined}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
            <Button variant="secondary" icon={HandCoins} onClick={() => setPayOpen(true)} disabled={!(s.balance > 0)}>Make payment</Button>
            <Button icon={Plus} onClick={() => navigate(`/app/purchases/new?supplier=${id}`)}>New purchase</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Purchase orders" value={active.length} icon={ShoppingCart} loading={hl} />
        <StatCard label="Total purchased" value={money(sum(active, (p) => p.total))} icon={Receipt} tone="blue" loading={hl} />
        <StatCard label="Total paid" value={money(sum(active, (p) => p.paidAmount) + sum(payments, (p) => p.amount))} icon={Wallet} tone="green" loading={hl} />
        <StatCard label="Balance payable" value={money(s.balance)} icon={Wallet} tone={s.balance > 0 ? 'red' : 'slate'} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Supplier information" action={<StatusBadge status={s.status} />} />
          <div className="p-5">
            <InfoList cols={1} items={[{ label: 'Phone', value: s.phone }, { label: 'Email', value: s.email || '—' }, { label: 'Address', value: s.address || '—' }, { label: 'Tax / registration', value: s.taxNumber || '—' }, { label: 'Payment terms', value: s.paymentTerms || '—' }, { label: 'Supplier since', value: formatDate(s.createdAt) }]} />
          </div>
        </Card>
        <Card className="overflow-hidden lg:col-span-2">
          <div className="px-4 pt-2">
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'purchases', label: 'Purchase history', icon: ShoppingCart, count: purchases.length }, { value: 'payments', label: 'Payments', icon: Wallet, count: payments.length }]} />
          </div>
          {tab === 'purchases' ? (
            <DataTable
              table={poTable}
              loading={hl}
              onRowClick={(p) => navigate(`/app/purchases/${p.id}`)}
              columns={[
                { key: 'poNumber', header: 'PO #', render: (p) => <span className="font-medium text-brand-600">{p.poNumber}</span> },
                { key: 'createdAt', header: 'Date', render: (p) => formatDate(p.createdAt) },
                { key: 'total', header: 'Total', align: 'right', render: (p) => money(p.total) },
                { key: 'paidAmount', header: 'Paid', align: 'right', render: (p) => money(p.paidAmount) },
                { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
                { key: 'paymentStatus', header: 'Payment', render: (p) => <StatusBadge status={p.paymentStatus} /> },
              ]}
            />
          ) : (
            <DataTable
              table={payTable}
              loading={hl}
              columns={[
                { key: 'createdAt', header: 'Date', render: (p) => formatDateTime(p.createdAt) },
                { key: 'method', header: 'Method', render: (p) => PAYMENT_METHOD_LABEL[p.method] || p.method },
                { key: 'note', header: 'Note', render: (p) => p.note || '—' },
                { key: 'amount', header: 'Amount', align: 'right', render: (p) => money(p.amount) },
              ]}
            />
          )}
        </Card>
      </div>
      <EntityFormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit supplier" schema={supplierSchema} fields={supplierFields} defaultValues={s} onSubmit={(v) => update.mutateAsync({ id, data: v })} loading={update.isPending} />
      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} title="Pay supplier" description={`Towards the balance owed to ${s.name}`} max={s.balance} money={money} loading={pay.isPending} onSubmit={(data) => pay.mutateAsync({ id, data })} />
    </div>
  );
}

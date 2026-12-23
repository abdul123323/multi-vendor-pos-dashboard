import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, HandCoins, Pencil, Receipt, ShoppingBag, Wallet, Undo2 } from 'lucide-react';
import { Avatar, Card, CardHeader, InfoList, PageHeader, PageSkeleton, ErrorState, StatCard, StatusBadge, Tabs, Badge } from '@/components/common/ui';
import { Button } from '@/components/common/Button';
import { DataTable } from '@/components/tables/DataTable';
import { EntityFormModal } from '@/components/forms/EntityFormModal';
import { PaymentModal } from '@/components/modals/PaymentModal';
import { customerHooks, useCustomerHistory, useCustomerPayment } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { useTableState } from '@/hooks/useTableState';
import { formatDate, formatDateTime, sum } from '@/utils/helpers';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { customerFields, customerSchema } from './CustomersPage';

export default function CustomerDetailsPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const money = useMoney();
  const { data: c, isLoading, error, refetch } = customerHooks.useGet(id);
  const { data: hist, isLoading: hl } = useCustomerHistory(id);
  const [tab, setTab] = useState('purchases');
  const [editOpen, setEditOpen] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const update = customerHooks.useUpdate({ onSuccess: () => setEditOpen(false) });
  const pay = useCustomerPayment({ onSuccess: () => setPayOpen(false) });

  const sales = hist?.sales || [];
  const ledger = useMemo(() => {
    if (!hist) return [];
    let rows = [
      ...hist.sales.map((s) => ({ id: s.id, date: s.createdAt, type: 'Sale', ref: s.invoiceNo, debit: s.total, credit: s.amountPaid - (s.change || 0), link: `/app/sales/${s.id}` })),
      ...hist.returns.map((r) => ({ id: r.id, date: r.createdAt, type: 'Return', ref: r.returnNo, debit: 0, credit: r.refundMethod === 'credit' ? r.refundAmount : 0, note: `Refund ${PAYMENT_METHOD_LABEL[r.refundMethod] || r.refundMethod}` })),
      ...hist.payments.map((p) => ({ id: p.id, date: p.createdAt, type: 'Payment', ref: PAYMENT_METHOD_LABEL[p.method], debit: 0, credit: p.amount, note: p.note })),
    ];
    rows = rows.sort((a, b) => b.date.localeCompare(a.date));
    return rows;
  }, [hist]);
  const salesTable = useTableState(sales, { searchKeys: ['invoiceNo'] });
  const ledgerTable = useTableState(ledger, {});

  if (isLoading) return <PageSkeleton />;
  if (error) return <ErrorState error={error} onRetry={refetch} />;

  return (
    <div className="space-y-6">
      <PageHeader
        breadcrumb={<Link to="/app/customers" className="inline-flex items-center gap-1 hover:text-slate-800"><ArrowLeft className="h-3.5 w-3.5" /> Customers</Link>}
        title={c.name}
        description={`Customer since ${formatDate(c.createdAt)}`}
        actions={
          <>
            <Button variant="secondary" icon={Pencil} onClick={() => setEditOpen(true)}>Edit</Button>
            <Button icon={HandCoins} onClick={() => setPayOpen(true)} disabled={!(c.balance > 0)}>Receive payment</Button>
          </>
        }
      />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Orders" value={sales.length} icon={ShoppingBag} loading={hl} />
        <StatCard label="Total spent" value={money(c.totalSpent)} icon={Wallet} tone="green" />
        <StatCard label="Average order" value={money(sales.length ? sum(sales, (s) => s.total) / sales.length : 0)} icon={Receipt} tone="blue" loading={hl} />
        <StatCard label="Balance due" value={money(c.balance)} icon={Wallet} tone={c.balance > 0 ? 'red' : 'slate'} hint={c.balance > 0 ? 'owed by customer' : c.balance < 0 ? 'store credit' : 'settled'} />
      </div>
      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Contact information" />
          <div className="space-y-5 p-5">
            <div className="flex items-center gap-3">
              <Avatar name={c.name} size="lg" />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">{c.name}</p>
                <StatusBadge status={c.status} />
              </div>
            </div>
            <InfoList cols={1} items={[{ label: 'Phone', value: c.phone }, { label: 'Email', value: c.email || '—' }, { label: 'Address', value: c.address || '—' }, { label: 'Notes', value: c.notes || '—' }]} />
          </div>
        </Card>
        <Card className="overflow-hidden lg:col-span-2">
          <div className="px-4 pt-2">
            <Tabs value={tab} onChange={setTab} tabs={[{ value: 'purchases', label: 'Purchase history', icon: ShoppingBag, count: sales.length }, { value: 'ledger', label: 'Transaction history', icon: Undo2, count: ledger.length }]} />
          </div>
          {tab === 'purchases' ? (
            <DataTable
              table={salesTable}
              loading={hl}
              onRowClick={(s) => navigate(`/app/sales/${s.id}`)}
              columns={[
                { key: 'invoiceNo', header: 'Invoice', render: (s) => <span className="font-medium text-brand-600">{s.invoiceNo}</span> },
                { key: 'createdAt', header: 'Date', render: (s) => formatDateTime(s.createdAt) },
                { key: 'items', header: 'Items', align: 'right', render: (s) => s.items.length },
                { key: 'total', header: 'Total', align: 'right', render: (s) => money(s.total) },
                { key: 'paymentStatus', header: 'Payment', render: (s) => <StatusBadge status={s.paymentStatus} /> },
              ]}
            />
          ) : (
            <DataTable
              table={ledgerTable}
              loading={hl}
              onRowClick={(r) => r.link && navigate(r.link)}
              columns={[
                { key: 'date', header: 'Date', render: (r) => formatDateTime(r.date) },
                { key: 'type', header: 'Type', render: (r) => <Badge tone={r.type === 'Sale' ? 'blue' : r.type === 'Payment' ? 'green' : 'purple'}>{r.type}</Badge> },
                { key: 'ref', header: 'Reference', render: (r) => <span>{r.ref}{r.note ? <span className="block text-xs text-slate-500">{r.note}</span> : null}</span> },
                { key: 'debit', header: 'Charged', align: 'right', render: (r) => (r.debit ? money(r.debit) : '—') },
                { key: 'credit', header: 'Paid / credited', align: 'right', render: (r) => (r.credit ? money(r.credit) : '—') },
              ]}
            />
          )}
        </Card>
      </div>

      <EntityFormModal open={editOpen} onClose={() => setEditOpen(false)} title="Edit customer" schema={customerSchema} fields={customerFields} defaultValues={c} onSubmit={(v) => update.mutateAsync({ id, data: v })} loading={update.isPending} />
      <PaymentModal open={payOpen} onClose={() => setPayOpen(false)} title="Receive payment" description={`Against ${c.name}'s outstanding balance`} max={c.balance} money={money} loading={pay.isPending} onSubmit={(data) => pay.mutateAsync({ id, data })} />
    </div>
  );
}

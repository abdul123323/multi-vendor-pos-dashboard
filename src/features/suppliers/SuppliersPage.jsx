import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Eye, Truck, Wallet, ShoppingCart } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { StatCard, StatusBadge } from '@/components/common/ui';
import { supplierHooks } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { cn, sum } from '@/utils/helpers';
import { req, opt, optEmail, phone, status, STATUS_OPTIONS } from '@/utils/validation';

export const supplierSchema = z.object({ name: req('Supplier name'), contactPerson: opt, phone, email: optEmail, address: opt, taxNumber: opt, paymentTerms: opt, notes: opt, status });
export const supplierFields = [
  { name: 'name', label: 'Supplier name', required: true, full: true },
  { name: 'contactPerson', label: 'Contact person' },
  { name: 'phone', label: 'Phone', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'taxNumber', label: 'Tax / registration no.' },
  { name: 'address', label: 'Address', full: true },
  { name: 'paymentTerms', label: 'Payment terms', type: 'select', options: ['Due on receipt', 'Net 7', 'Net 15', 'Net 30', 'Net 60'].map((v) => ({ value: v, label: v })) },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];

export default function SuppliersPage() {
  const money = useMoney();
  const navigate = useNavigate();
  const { data = [] } = supplierHooks.useList();

  const columns = [
    {
      key: 'name',
      header: 'Supplier',
      sortable: true,
      render: (r) => (
        <div className="min-w-0">
          <p className="truncate font-medium text-slate-900 dark:text-white">{r.name}</p>
          <p className="truncate text-xs text-slate-500">{r.contactPerson || '—'}</p>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone' },
    { key: 'email', header: 'Email', render: (r) => r.email || '—' },
    { key: 'paymentTerms', header: 'Terms' },
    { key: 'balance', header: 'Payable', sortable: true, align: 'right', render: (r) => <span className={cn('font-medium', r.balance > 0 && 'text-red-600')}>{money(r.balance)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <CrudPage
      title="Suppliers"
      label="Supplier"
      description="Vendors you purchase stock from, with balances and purchase history."
      hooks={supplierHooks}
      columns={columns}
      fields={supplierFields}
      schema={supplierSchema}
      searchKeys={['name', 'contactPerson', 'phone', 'email']}
      filters={[{ key: 'status', label: 'Statuses', options: STATUS_OPTIONS }]}
      initialSort="name"
      emptyValues={{ name: '', contactPerson: '', phone: '', email: '', address: '', taxNumber: '', paymentTerms: 'Net 30', notes: '', status: 'active' }}
      onRowClick={(r) => navigate(`/app/suppliers/${r.id}`)}
      rowActions={(r) => [
        { label: 'View details', icon: Eye, onClick: () => navigate(`/app/suppliers/${r.id}`) },
        { label: 'New purchase', icon: ShoppingCart, onClick: () => navigate(`/app/purchases/new?supplier=${r.id}`) },
      ]}
      above={
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
          <StatCard label="Suppliers" value={data.length} icon={Truck} />
          <StatCard label="Active" value={data.filter((s) => s.status === 'active').length} icon={Truck} tone="green" />
          <StatCard label="Total payables" value={money(sum(data.filter((s) => s.balance > 0), (s) => s.balance))} icon={Wallet} tone="red" />
        </div>
      }
    />
  );
}

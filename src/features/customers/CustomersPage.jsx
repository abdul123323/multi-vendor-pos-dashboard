import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { Eye, Users, Wallet, UserCheck } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { Avatar, StatCard, StatusBadge } from '@/components/common/ui';
import { customerHooks } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { cn, sum } from '@/utils/helpers';
import { req, opt, optEmail, phone, status, STATUS_OPTIONS } from '@/utils/validation';

const schema = z.object({ name: req('Name'), phone, email: optEmail, address: opt, notes: opt, status });
export const customerFields = [
  { name: 'name', label: 'Full name / company', required: true, full: true },
  { name: 'phone', label: 'Phone', required: true, placeholder: '+1 555 000 0000' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'address', label: 'Address', full: true },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  { name: 'notes', label: 'Notes', type: 'textarea' },
];
export const customerSchema = schema;

export default function CustomersPage() {
  const money = useMoney();
  const navigate = useNavigate();
  const { data = [] } = customerHooks.useList();

  const columns = [
    {
      key: 'name',
      header: 'Customer',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-3">
          <Avatar name={r.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium text-slate-900 dark:text-white">{r.name}</p>
            <p className="truncate text-xs text-slate-500">{r.email || '—'}</p>
          </div>
        </div>
      ),
    },
    { key: 'phone', header: 'Phone' },
    { key: 'address', header: 'Address', render: (r) => <span className="line-clamp-1 text-slate-500">{r.address || '—'}</span> },
    { key: 'totalSpent', header: 'Total spent', sortable: true, align: 'right', render: (r) => money(r.totalSpent) },
    { key: 'balance', header: 'Balance due', sortable: true, align: 'right', render: (r) => <span className={cn('font-medium', r.balance > 0 ? 'text-red-600' : r.balance < 0 ? 'text-emerald-600' : '')}>{money(r.balance)}</span> },
    { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <CrudPage
      title="Customers"
      label="Customer"
      description="Customer profiles, purchase history and outstanding balances."
      hooks={customerHooks}
      columns={columns}
      fields={customerFields}
      schema={schema}
      searchKeys={['name', 'phone', 'email', 'address']}
      searchPlaceholder="Search name, phone, email…"
      filters={[{ key: 'status', label: 'Statuses', options: STATUS_OPTIONS }]}
      initialSort="name"
      emptyValues={{ name: '', phone: '', email: '', address: '', notes: '', status: 'active' }}
      onRowClick={(r) => navigate(`/app/customers/${r.id}`)}
      rowActions={(r) => [{ label: 'View details', icon: Eye, onClick: () => navigate(`/app/customers/${r.id}`) }]}
      above={
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Customers" value={data.length} icon={Users} />
          <StatCard label="Active" value={data.filter((c) => c.status === 'active').length} icon={UserCheck} tone="green" />
          <StatCard label="Lifetime revenue" value={money(sum(data, (c) => c.totalSpent))} icon={Wallet} tone="blue" />
          <StatCard label="Receivables" value={money(sum(data.filter((c) => c.balance > 0), (c) => c.balance))} icon={Wallet} tone="red" />
        </div>
      }
    />
  );
}

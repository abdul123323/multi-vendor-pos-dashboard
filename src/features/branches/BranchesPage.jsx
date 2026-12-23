import { useMemo } from 'react';
import { z } from 'zod';
import { Star, Store } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { Badge, StatCard, StatusBadge } from '@/components/common/ui';
import { branchHooks, employeeHooks, productHooks } from '@/hooks/useData';
import { useMoney } from '@/hooks/useLookups';
import { req, opt, optPhone, status, STATUS_OPTIONS } from '@/utils/validation';

const schema = z.object({ name: req('Branch name'), code: req('Branch code'), address: req('Address'), phone: optPhone, manager: opt, isMain: z.boolean().optional(), status });
const fields = [
  { name: 'name', label: 'Branch name', required: true, placeholder: 'e.g. Downtown' },
  { name: 'code', label: 'Branch code', required: true, placeholder: 'e.g. TZ-04', hint: 'Used in invoice & transfer references' },
  { name: 'address', label: 'Address', required: true, full: true },
  { name: 'phone', label: 'Phone' },
  { name: 'manager', label: 'Branch manager' },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
  { name: 'isMain', label: 'Main branch', type: 'switch', hint: 'The head office / default branch for new staff' },
];

export default function BranchesPage() {
  const money = useMoney();
  const { data: branches = [] } = branchHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const { data: staff = [] } = employeeHooks.useList();

  const stats = useMemo(() => {
    const m = {};
    branches.forEach((b) => {
      m[b.id] = {
        value: products.reduce((a, p) => a + Number(p.stock?.[b.id] || 0) * p.costPrice, 0),
        staff: staff.filter((u) => u.branchId === b.id).length,
      };
    });
    return m;
  }, [branches, products, staff]);

  const columns = [
    {
      key: 'name',
      header: 'Branch',
      sortable: true,
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-medium text-slate-900 dark:text-white">{r.name}</span>
          {r.isMain && (
            <Badge tone="indigo">
              <Star className="h-3 w-3" /> Main
            </Badge>
          )}
        </div>
      ),
    },
    { key: 'code', header: 'Code', sortable: true, render: (r) => <span className="font-mono text-xs">{r.code}</span> },
    { key: 'address', header: 'Address', render: (r) => <span className="line-clamp-1">{r.address}</span> },
    { key: 'manager', header: 'Manager', sortable: true },
    { key: 'staff', header: 'Staff', align: 'right', render: (r) => stats[r.id]?.staff ?? 0, csv: (r) => stats[r.id]?.staff ?? 0 },
    { key: 'value', header: 'Stock value', align: 'right', render: (r) => money(stats[r.id]?.value), csv: (r) => stats[r.id]?.value },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <CrudPage
      title="Branches"
      label="Branch"
      description="Store locations for this business. Stock, sales and staff are tracked per branch."
      hooks={branchHooks}
      columns={columns}
      fields={fields}
      schema={schema}
      searchKeys={['name', 'code', 'address', 'manager']}
      filters={[{ key: 'status', label: 'Statuses', options: STATUS_OPTIONS }]}
      initialSort="code"
      emptyValues={{ name: '', code: '', address: '', phone: '', manager: '', isMain: false, status: 'active' }}
      above={
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Branches" value={branches.length} icon={Store} />
          <StatCard label="Active" value={branches.filter((b) => b.status === 'active').length} icon={Store} tone="green" />
          <StatCard label="Total staff" value={staff.length} icon={Store} tone="blue" />
          <StatCard label="Inventory value (cost)" value={money(Object.values(stats).reduce((a, s) => a + s.value, 0))} icon={Store} tone="amber" />
        </div>
      }
    />
  );
}

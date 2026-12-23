import { useMemo } from 'react';
import { z } from 'zod';
import { CrudPage } from '@/components/tables/CrudPage';
import { StatusBadge } from '@/components/common/ui';
import { brandHooks, productHooks } from '@/hooks/useData';
import { formatDate } from '@/utils/helpers';
import { req, opt, status, STATUS_OPTIONS } from '@/utils/validation';

const schema = z.object({ name: req('Brand name'), description: opt, status });
const fields = [
  { name: 'name', label: 'Brand name', required: true, placeholder: 'e.g. Samsung', full: true },
  { name: 'description', label: 'Description', type: 'textarea' },
  { name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS },
];

export default function BrandsPage() {
  const { data: products = [] } = productHooks.useList();
  const counts = useMemo(() => products.reduce((m, p) => ({ ...m, [p.brandId]: (m[p.brandId] || 0) + 1 }), {}), [products]);
  const columns = [
    { key: 'name', header: 'Brand', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
    { key: 'description', header: 'Description', render: (r) => <span className="line-clamp-1 text-slate-500">{r.description || '—'}</span> },
    { key: 'products', header: 'Products', align: 'right', render: (r) => counts[r.id] || 0, csv: (r) => counts[r.id] || 0 },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
    { key: 'createdAt', header: 'Created', sortable: true, render: (r) => formatDate(r.createdAt), csv: (r) => formatDate(r.createdAt) },
  ];
  return (
    <CrudPage
      title="Brands"
      label="Brand"
      description="Manufacturers and labels used across your catalog."
      hooks={brandHooks}
      columns={columns}
      fields={fields}
      schema={schema}
      searchKeys={['name', 'description']}
      filters={[{ key: 'status', label: 'Statuses', options: STATUS_OPTIONS }]}
      initialSort="name"
      emptyValues={{ name: '', description: '', status: 'active' }}
    />
  );
}

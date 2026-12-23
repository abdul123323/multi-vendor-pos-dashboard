import { useMemo, useState } from 'react';
import { z } from 'zod';
import { FolderTree, Tags } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { PageHeader, StatusBadge, Tabs } from '@/components/common/ui';
import { categoryHooks, productHooks } from '@/hooks/useData';
import { req, opt, status, STATUS_OPTIONS } from '@/utils/validation';

/** Categories & subcategories share one collection (subcategory = parentId set) */
export default function CategoriesPage() {
  const [tab, setTab] = useState('categories');
  const { data: all = [] } = categoryHooks.useList();
  const { data: products = [] } = productHooks.useList();
  const parents = all.filter((c) => !c.parentId);
  const parentMap = Object.fromEntries(parents.map((c) => [c.id, c.name]));
  const parentOptions = parents.map((c) => ({ value: c.id, label: c.name }));

  const counts = useMemo(() => {
    const m = {};
    products.forEach((p) => {
      m[p.categoryId] = (m[p.categoryId] || 0) + 1;
      if (p.subcategoryId) m[p.subcategoryId] = (m[p.subcategoryId] || 0) + 1;
    });
    return m;
  }, [products]);

  const isSub = tab === 'subcategories';
  const schema = isSub ? z.object({ name: req('Name'), parentId: req('Parent category'), description: opt, status }) : z.object({ name: req('Name'), description: opt, status });
  const fields = [
    { name: 'name', label: isSub ? 'Subcategory name' : 'Category name', required: true },
    ...(isSub ? [{ name: 'parentId', label: 'Parent category', type: 'select', options: parentOptions, placeholder: 'Select category', required: true }] : [{ name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }]),
    { name: 'description', label: 'Description', type: 'textarea' },
    ...(isSub ? [{ name: 'status', label: 'Status', type: 'select', options: STATUS_OPTIONS }] : []),
  ];

  const columns = [
    { key: 'name', header: 'Name', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
    ...(isSub
      ? [{ key: 'parentId', header: 'Parent category', sortable: true, render: (r) => parentMap[r.parentId] || '—', csv: (r) => parentMap[r.parentId] }]
      : [{ key: 'subs', header: 'Subcategories', align: 'right', render: (r) => all.filter((c) => c.parentId === r.id).length, csv: (r) => all.filter((c) => c.parentId === r.id).length }]),
    { key: 'description', header: 'Description', render: (r) => <span className="line-clamp-1 text-slate-500">{r.description || '—'}</span> },
    { key: 'products', header: 'Products', align: 'right', render: (r) => counts[r.id] || 0, csv: (r) => counts[r.id] || 0 },
    { key: 'status', header: 'Status', sortable: true, render: (r) => <StatusBadge status={r.status} /> },
  ];

  return (
    <div className="space-y-4">
      <PageHeader title="Categories" description="Organise products into categories and subcategories for faster search and reporting." />
      <Tabs
        value={tab}
        onChange={setTab}
        tabs={[
          { value: 'categories', label: 'Categories', icon: Tags, count: parents.length },
          { value: 'subcategories', label: 'Subcategories', icon: FolderTree, count: all.length - parents.length },
        ]}
      />
      <CrudPage
        key={tab}
        hideHeader
        title={isSub ? 'Subcategories' : 'Categories'}
        label={isSub ? 'Subcategory' : 'Category'}
        hooks={categoryHooks}
        filterFn={isSub ? (c) => !!c.parentId : (c) => !c.parentId}
        columns={columns}
        fields={fields}
        schema={schema}
        searchKeys={['name', 'description']}
        filters={isSub ? [{ key: 'parentId', label: 'Parents', options: parentOptions }, { key: 'status', label: 'Statuses', options: STATUS_OPTIONS }] : [{ key: 'status', label: 'Statuses', options: STATUS_OPTIONS }]}
        initialSort="name"
        emptyValues={{ name: '', description: '', status: 'active', parentId: '' }}
        toPayload={(v) => ({ ...v, parentId: isSub ? v.parentId : null })}
        above={
          <div className="flex justify-end">
            <AddButtonHint isSub={isSub} />
          </div>
        }
      />
    </div>
  );
}

const AddButtonHint = ({ isSub }) => <p className="text-xs text-slate-500">{isSub ? 'Subcategories appear in the product form once a parent category is chosen.' : 'Categories with products or subcategories cannot be deleted.'}</p>;

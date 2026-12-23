import { useMemo, useState } from 'react';
import { z } from 'zod';
import { Layers, Receipt, Wallet, TrendingUp, CalendarDays } from 'lucide-react';
import { CrudPage } from '@/components/tables/CrudPage';
import { Badge, Card, CardHeader, PageHeader, StatCard, Tabs } from '@/components/common/ui';
import { DateRangeFilter, defaultRange, inDateRange } from '@/components/common/DateRangeFilter';
import { DonutChart } from '@/components/charts';
import { expenseHooks, expenseCategoryHooks } from '@/hooks/useData';
import { useLookups, useMoney } from '@/hooks/useLookups';
import { PAYMENT_METHODS, PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { formatDate, sum } from '@/utils/helpers';
import { req, opt, num } from '@/utils/validation';

const expenseSchema = z.object({ title: req('Title'), categoryId: req('Category'), branchId: req('Branch'), amount: num(0.01, 'Amount'), date: req('Date'), paymentMethod: req('Payment method'), reference: opt, note: opt });
const categorySchema = z.object({ name: req('Name'), description: opt });

export default function ExpensesPage() {
  const money = useMoney();
  const [tab, setTab] = useState('expenses');
  const [range, setRange] = useState(defaultRange('90d'));
  const { data: expenses = [] } = expenseHooks.useList();
  const { data: cats = [] } = expenseCategoryHooks.useList();
  const { branchOptions, branchMap } = useLookups();
  const catMap = Object.fromEntries(cats.map((c) => [c.id, c.name]));
  const catOptions = cats.map((c) => ({ value: c.id, label: c.name }));

  const inRange = useMemo(() => expenses.filter((e) => range.preset === 'all' || inDateRange(e.date, range)), [expenses, range]);
  const byCat = useMemo(() => {
    const m = {};
    inRange.forEach((e) => (m[e.categoryId] = (m[e.categoryId] || 0) + e.amount));
    return Object.entries(m).map(([id, value]) => ({ name: catMap[id] || 'Other', value })).sort((a, b) => b.value - a.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inRange, cats]);

  const expenseFields = [
    { name: 'title', label: 'Title', required: true, full: true, placeholder: 'e.g. Electricity bill — November' },
    { name: 'categoryId', label: 'Category', type: 'select', options: catOptions, placeholder: 'Select category', required: true },
    { name: 'branchId', label: 'Branch', type: 'select', options: branchOptions, placeholder: 'Select branch', required: true },
    { name: 'amount', label: 'Amount', type: 'number', required: true, prefix: money.currency === 'USD' ? '$' : undefined },
    { name: 'date', label: 'Date', type: 'date', required: true },
    { name: 'paymentMethod', label: 'Paid via', type: 'select', options: PAYMENT_METHODS },
    { name: 'reference', label: 'Reference / receipt no.' },
    { name: 'note', label: 'Note', type: 'textarea' },
  ];

  const columns = [
    { key: 'date', header: 'Date', sortable: true, render: (r) => formatDate(r.date), csv: (r) => formatDate(r.date) },
    { key: 'title', header: 'Expense', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.title}</span> },
    { key: 'categoryId', header: 'Category', render: (r) => <Badge tone="gray">{catMap[r.categoryId] || '—'}</Badge>, csv: (r) => catMap[r.categoryId] },
    { key: 'branchId', header: 'Branch', render: (r) => branchMap[r.branchId]?.name || '—', csv: (r) => branchMap[r.branchId]?.name },
    { key: 'paymentMethod', header: 'Paid via', render: (r) => PAYMENT_METHOD_LABEL[r.paymentMethod] || r.paymentMethod },
    { key: 'reference', header: 'Ref', render: (r) => <span className="font-mono text-xs">{r.reference || '—'}</span> },
    { key: 'amount', header: 'Amount', sortable: true, align: 'right', render: (r) => <span className="font-medium">{money(r.amount)}</span> },
  ];

  const total = sum(inRange, (e) => e.amount);
  const days = Math.max(1, new Set(inRange.map((e) => e.date.slice(0, 7))).size);

  return (
    <div className="space-y-4">
      <PageHeader title="Expenses" description="Track operating costs such as rent, utilities and payroll per branch." />
      <Tabs value={tab} onChange={setTab} tabs={[{ value: 'expenses', label: 'Expenses', icon: Receipt, count: expenses.length }, { value: 'categories', label: 'Expense categories', icon: Layers, count: cats.length }]} />
      {tab === 'expenses' ? (
        <CrudPage
          hideHeader
          title="Expenses"
          label="Expense"
          hooks={expenseHooks}
          rows={inRange}
          columns={columns}
          fields={expenseFields}
          schema={expenseSchema}
          bulkStatus={false}
          searchKeys={['title', 'reference', 'note']}
          filters={[
            { key: 'categoryId', label: 'Categories', options: catOptions },
            { key: 'branchId', label: 'Branches', options: branchOptions },
            { key: 'paymentMethod', label: 'Methods', options: PAYMENT_METHODS },
          ]}
          initialSort="date"
          initialDir="desc"
          emptyValues={{ title: '', categoryId: '', branchId: branchOptions[0]?.value || '', amount: undefined, date: new Date().toISOString().slice(0, 10), paymentMethod: 'cash', reference: '', note: '' }}
          toForm={(r) => ({ ...r, date: r.date?.slice(0, 10) })}
          toPayload={(v) => ({ ...v, date: new Date(`${v.date}T12:00:00`).toISOString() })}
          above={
            <div className="space-y-4">
              <DateRangeFilter value={range} onChange={setRange} allowAll presets={['month', 'last_month', '30d', '90d', 'year']} />
              <div className="grid gap-4 lg:grid-cols-3">
                <div className="grid grid-cols-2 gap-4 lg:col-span-2">
                  <StatCard label="Total expenses" value={money(total)} icon={Wallet} tone="red" />
                  <StatCard label="Entries" value={inRange.length} icon={Receipt} />
                  <StatCard label="Monthly average" value={money(total / days)} icon={CalendarDays} tone="amber" />
                  <StatCard label="Top category" value={byCat[0]?.name || '—'} icon={TrendingUp} tone="blue" hint={byCat[0] ? money(byCat[0].value) : undefined} />
                </div>
                <Card>
                  <CardHeader title="By category" />
                  <div className="p-4">
                    <DonutChart data={byCat} format={money} height={190} />
                  </div>
                </Card>
              </div>
            </div>
          }
        />
      ) : (
        <CrudPage
          hideHeader
          title="Expense categories"
          label="Category"
          hooks={expenseCategoryHooks}
          bulkStatus={false}
          columns={[
            { key: 'name', header: 'Name', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
            { key: 'description', header: 'Description', render: (r) => r.description || '—' },
            { key: 'count', header: 'Entries', align: 'right', render: (r) => expenses.filter((e) => e.categoryId === r.id).length },
            { key: 'total', header: 'Total spent', align: 'right', render: (r) => money(sum(expenses.filter((e) => e.categoryId === r.id), (e) => e.amount)) },
          ]}
          fields={[{ name: 'name', label: 'Name', required: true, full: true }, { name: 'description', label: 'Description', type: 'textarea' }]}
          schema={categorySchema}
          initialSort="name"
          emptyValues={{ name: '', description: '' }}
        />
      )}
    </div>
  );
}

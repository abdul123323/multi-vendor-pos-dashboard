import { Link } from 'react-router-dom';
import {
  AlertTriangle, BadgePercent, Banknote, Boxes, Building2, CircleDollarSign, Coins, CreditCard, PackageX, Receipt,
  ShoppingBag, ShoppingCart, TrendingDown, TrendingUp, Truck, Undo2, Users, Wallet,
} from 'lucide-react';
import { Badge, StatusBadge } from '@/components/common/ui';
import { BarsChart, DonutChart, TrendChart } from '@/components/charts';
import { PAYMENT_METHOD_LABEL } from '@/utils/constants';
import { formatDate, formatDateTime, formatNumber } from '@/utils/helpers';

/** Report tabs. `pointInTime` reports ignore the date range. */
export const REPORT_TABS = [
  { value: 'sales', label: 'Sales', icon: Receipt },
  { value: 'profit', label: 'Profit', icon: TrendingUp },
  { value: 'purchases', label: 'Purchases', icon: ShoppingCart },
  { value: 'inventory', label: 'Inventory', icon: Boxes, pointInTime: true },
  { value: 'valuation', label: 'Stock Valuation', icon: Coins, pointInTime: true },
  { value: 'expenses', label: 'Expenses', icon: Wallet },
  { value: 'customers', label: 'Customers', icon: Users },
  { value: 'products', label: 'Product Performance', icon: ShoppingBag },
  { value: 'branches', label: 'Branch-wise', icon: Building2 },
  { value: 'payments', label: 'Payments', icon: CreditCard },
];

const methodLabel = (m) => PAYMENT_METHOD_LABEL[m] || m;
const stockTone = (s) => (s === 'Out of stock' ? 'red' : s === 'Low stock' ? 'amber' : 'green');
const linkCls = 'font-medium text-brand-600 hover:underline';

/**
 * Builds the view model for a report tab from the reportService payload.
 * Returns { stats, charts, table: { title, rows, columns, searchKeys, initialSort, csvName } }
 * Columns may define `csv(row)` for export; otherwise the raw `key` value is used.
 */
export function buildReport(type, d, money) {
  const s = d?.summary || {};
  switch (type) {
    case 'sales':
      return {
        stats: [
          { label: 'Net revenue', value: money(s.revenue), icon: CircleDollarSign, tone: 'green' },
          { label: 'Orders', value: formatNumber(s.orders), icon: Receipt, hint: `Avg ${money(s.avgOrder)}` },
          { label: 'Discounts given', value: money(s.discounts), icon: BadgePercent, tone: 'amber', hint: `Gross ${money(s.gross)}` },
          { label: 'Refunds', value: money(s.refunds), icon: Undo2, tone: 'red', hint: `Tax collected ${money(s.tax)}` },
        ],
        charts: [{ title: 'Revenue & orders', subtitle: 'Daily net revenue', span: 3, node: <TrendChart data={d?.series} series={[{ key: 'revenue', label: 'Revenue' }]} format={money} /> }],
        table: {
          title: 'Sales transactions',
          rows: d?.rows || [],
          searchKeys: ['invoiceNo', 'customerName', 'cashierName'],
          initialSort: 'createdAt',
          initialDir: 'desc',
          columns: [
            { key: 'invoiceNo', header: 'Invoice', sortable: true, render: (r) => <Link to={`/app/sales/${r.id}`} className={linkCls}>{r.invoiceNo}</Link> },
            { key: 'createdAt', header: 'Date', sortable: true, render: (r) => formatDateTime(r.createdAt), csv: (r) => formatDateTime(r.createdAt) },
            { key: 'customerName', header: 'Customer', sortable: true },
            { key: 'cashierName', header: 'Cashier' },
            { key: 'subtotal', header: 'Subtotal', align: 'right', sortable: true, render: (r) => money(r.subtotal) },
            { key: 'discountTotal', header: 'Discount', align: 'right', render: (r) => (r.discountTotal ? money(r.discountTotal) : '—') },
            { key: 'taxTotal', header: 'Tax', align: 'right', render: (r) => money(r.taxTotal) },
            { key: 'total', header: 'Total', align: 'right', sortable: true, render: (r) => <span className="font-medium">{money(r.total)}</span> },
            { key: 'paymentStatus', header: 'Payment', render: (r) => <StatusBadge status={r.paymentStatus} /> },
          ],
        },
      };

    case 'profit':
      return {
        stats: [
          { label: 'Revenue (ex. tax)', value: money(s.revenue), icon: CircleDollarSign },
          { label: 'Cost of goods sold', value: money(s.cogs), icon: Boxes, tone: 'slate' },
          { label: 'Gross profit', value: money(s.grossProfit), icon: TrendingUp, tone: 'green', hint: `${s.margin ?? 0}% margin` },
          { label: 'Net profit', value: money(s.netProfit), icon: s.netProfit >= 0 ? TrendingUp : TrendingDown, tone: s.netProfit >= 0 ? 'green' : 'red', hint: `after ${money(s.expenses)} expenses` },
        ],
        charts: [
          { title: 'Profit vs expenses', subtitle: 'Daily gross profit, expenses and net', span: 3, node: <TrendChart data={d?.series} series={[{ key: 'profit', label: 'Gross profit' }, { key: 'expenses', label: 'Expenses' }, { key: 'net', label: 'Net profit' }]} format={money} /> },
        ],
        table: {
          title: 'Daily profit & loss',
          rows: (d?.series || []).map((r) => ({ ...r, id: r.date })),
          searchKeys: ['label'],
          initialSort: 'date',
          initialDir: 'desc',
          columns: [
            { key: 'date', header: 'Date', sortable: true, render: (r) => formatDate(r.date) },
            { key: 'orders', header: 'Orders', align: 'right', sortable: true },
            { key: 'revenue', header: 'Revenue', align: 'right', sortable: true, render: (r) => money(r.revenue) },
            { key: 'cost', header: 'COGS', align: 'right', render: (r) => money(r.cost) },
            { key: 'profit', header: 'Gross profit', align: 'right', sortable: true, render: (r) => money(r.profit) },
            { key: 'expenses', header: 'Expenses', align: 'right', render: (r) => money(r.expenses) },
            { key: 'net', header: 'Net', align: 'right', sortable: true, render: (r) => <span className={r.net < 0 ? 'font-medium text-red-600' : 'font-medium text-emerald-600'}>{money(r.net)}</span> },
          ],
        },
      };

    case 'purchases':
      return {
        stats: [
          { label: 'Purchase orders', value: formatNumber(s.orders), icon: ShoppingCart },
          { label: 'Total purchased', value: money(s.total), icon: Truck, tone: 'blue' },
          { label: 'Paid to suppliers', value: money(s.paid), icon: Banknote, tone: 'green' },
          { label: 'Outstanding payables', value: money(s.due), icon: AlertTriangle, tone: s.due > 0 ? 'red' : 'slate' },
        ],
        charts: [{ title: 'Purchases by supplier', subtitle: 'Total vs paid', span: 3, node: <BarsChart data={(d?.bySupplier || []).slice(0, 8)} xKey="supplier" series={[{ key: 'total', label: 'Total' }, { key: 'paid', label: 'Paid' }]} format={money} horizontal height={Math.max(200, (d?.bySupplier?.length || 1) * 44)} /> }],
        table: {
          title: 'Purchase orders',
          rows: d?.rows || [],
          searchKeys: ['poNumber', 'supplierName'],
          initialSort: 'createdAt',
          initialDir: 'desc',
          columns: [
            { key: 'poNumber', header: 'PO number', sortable: true, render: (r) => <Link to={`/app/purchases/${r.id}`} className={linkCls}>{r.poNumber}</Link> },
            { key: 'createdAt', header: 'Date', sortable: true, render: (r) => formatDate(r.createdAt), csv: (r) => formatDate(r.createdAt) },
            { key: 'supplierName', header: 'Supplier', sortable: true },
            { key: 'status', header: 'Status', render: (r) => <StatusBadge status={r.status} /> },
            { key: 'total', header: 'Total', align: 'right', sortable: true, render: (r) => money(r.total) },
            { key: 'paidAmount', header: 'Paid', align: 'right', render: (r) => money(r.paidAmount) },
            { key: 'due', header: 'Due', align: 'right', render: (r) => money(r.total - r.paidAmount), csv: (r) => r.total - r.paidAmount },
            { key: 'paymentStatus', header: 'Payment', render: (r) => <StatusBadge status={r.paymentStatus} /> },
          ],
        },
      };

    case 'inventory':
      return {
        stats: [
          { label: 'Products', value: formatNumber(s.products), icon: Boxes },
          { label: 'Units on hand', value: formatNumber(s.units), icon: ShoppingBag, tone: 'blue', hint: 'excludes weighed items' },
          { label: 'Low stock', value: formatNumber(s.lowStock), icon: AlertTriangle, tone: 'amber' },
          { label: 'Out of stock', value: formatNumber(s.outOfStock), icon: PackageX, tone: 'red' },
        ],
        charts: [
          {
            title: 'Stock health',
            subtitle: 'Products by stock status',
            node: <DonutChart data={[{ name: 'In stock', value: (s.products || 0) - (s.lowStock || 0) - (s.outOfStock || 0) }, { name: 'Low stock', value: s.lowStock || 0 }, { name: 'Out of stock', value: s.outOfStock || 0 }]} />,
          },
          { title: 'Units by category', subtitle: 'Quantity on hand', span: 2, node: <BarsChart data={d?.byCategory || []} xKey="category" series={[{ key: 'qty', label: 'Quantity' }]} format={(v) => formatNumber(v, 2)} /> },
        ],
        table: inventoryTable(d, money),
      };

    case 'valuation':
      return {
        stats: [
          { label: 'Stock value at cost', value: money(s.costValue), icon: Coins },
          { label: 'Stock value at retail', value: money(s.retailValue), icon: CircleDollarSign, tone: 'green' },
          { label: 'Potential profit', value: money((s.retailValue || 0) - (s.costValue || 0)), icon: TrendingUp, tone: 'blue', hint: s.retailValue ? `${formatNumber((((s.retailValue - s.costValue) / s.retailValue) * 100) || 0, 1)}% margin` : undefined },
          { label: 'Products valued', value: formatNumber(s.products), icon: Boxes, tone: 'slate' },
        ],
        charts: [
          { title: 'Value by category', subtitle: 'Cost vs retail', span: 2, node: <BarsChart data={d?.byCategory || []} xKey="category" series={[{ key: 'costValue', label: 'Cost' }, { key: 'retailValue', label: 'Retail' }]} format={money} /> },
          { title: 'Value by branch', subtitle: 'At cost', node: <DonutChart data={(d?.byBranch || []).map((b) => ({ name: b.branch, value: b.costValue }))} format={money} /> },
        ],
        table: {
          ...inventoryTable(d, money),
          title: 'Valuation by product',
          initialSort: 'costValue',
          initialDir: 'desc',
        },
      };

    case 'expenses':
      return {
        stats: [
          { label: 'Total expenses', value: money(s.total), icon: Wallet, tone: 'red' },
          { label: 'Entries', value: formatNumber(s.count), icon: Receipt },
          { label: 'Average expense', value: money(s.avg), icon: Coins, tone: 'slate' },
          { label: 'Top category', value: s.topCategory, icon: BadgePercent, tone: 'amber' },
        ],
        charts: [
          { title: 'Daily expenses', span: 2, node: <TrendChart data={d?.series} series={[{ key: 'expenses', label: 'Expenses', colorIndex: 1 }]} format={money} /> },
          { title: 'By category', node: <DonutChart data={(d?.byCategory || []).slice(0, 6).map((c) => ({ name: c.category, value: c.amount }))} format={money} /> },
        ],
        table: {
          title: 'Expense entries',
          rows: d?.rows || [],
          searchKeys: ['title', 'category', 'branch', 'reference', 'paidTo'],
          initialSort: 'date',
          initialDir: 'desc',
          columns: [
            { key: 'date', header: 'Date', sortable: true, render: (r) => formatDate(r.date), csv: (r) => formatDate(r.date) },
            { key: 'title', header: 'Expense', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.title || r.description || '—'}</span>, csv: (r) => r.title || r.description },
            { key: 'category', header: 'Category', sortable: true, render: (r) => <Badge>{r.category}</Badge> },
            { key: 'branch', header: 'Branch', sortable: true },
            { key: 'paymentMethod', header: 'Method', render: (r) => methodLabel(r.paymentMethod) || '—' },
            { key: 'amount', header: 'Amount', align: 'right', sortable: true, render: (r) => <span className="font-medium">{money(r.amount)}</span> },
          ],
        },
      };

    case 'customers':
      return {
        stats: [
          { label: 'Customers', value: formatNumber(s.customers), icon: Users },
          { label: 'Active in period', value: formatNumber(s.active), icon: ShoppingBag, tone: 'green' },
          { label: 'Receivables', value: money(s.receivables), icon: AlertTriangle, tone: s.receivables > 0 ? 'red' : 'slate' },
          { label: 'Registered revenue', value: money(s.registeredRevenue), icon: CircleDollarSign, tone: 'blue', hint: `Walk-in ${money(s.walkInRevenue)}` },
        ],
        charts: [
          { title: 'Top customers', subtitle: 'By spend in period', span: 2, node: <BarsChart data={(d?.rows || []).filter((r) => r.spent > 0).slice(0, 8)} xKey="name" series={[{ key: 'spent', label: 'Spent' }]} format={money} horizontal height={300} /> },
          { title: 'Revenue mix', node: <DonutChart data={[{ name: 'Registered', value: s.registeredRevenue || 0 }, { name: 'Walk-in', value: s.walkInRevenue || 0 }]} format={money} /> },
        ],
        table: {
          title: 'Customer summary',
          rows: d?.rows || [],
          searchKeys: ['name', 'phone'],
          initialSort: 'spent',
          initialDir: 'desc',
          columns: [
            { key: 'name', header: 'Customer', sortable: true, render: (r) => <Link to={`/app/customers/${r.id}`} className={linkCls}>{r.name}</Link> },
            { key: 'phone', header: 'Phone' },
            { key: 'orders', header: 'Orders', align: 'right', sortable: true },
            { key: 'spent', header: 'Spent', align: 'right', sortable: true, render: (r) => money(r.spent) },
            { key: 'avgOrder', header: 'Avg order', align: 'right', sortable: true, render: (r) => money(r.avgOrder) },
            { key: 'balance', header: 'Balance', align: 'right', sortable: true, render: (r) => <span className={r.balance > 0 ? 'font-medium text-red-600' : ''}>{money(r.balance)}</span> },
            { key: 'lastPurchase', header: 'Last purchase', sortable: true, render: (r) => (r.lastPurchase ? formatDate(r.lastPurchase) : '—'), csv: (r) => (r.lastPurchase ? formatDate(r.lastPurchase) : '') },
          ],
        },
      };

    case 'products':
      return {
        stats: [
          { label: 'Products sold', value: formatNumber(s.productsSold), icon: ShoppingBag },
          { label: 'Revenue', value: money(s.revenue), icon: CircleDollarSign, tone: 'green', hint: `${formatNumber(s.unitsSold)} units` },
          { label: 'Profit', value: money(s.profit), icon: TrendingUp, tone: 'blue' },
          { label: 'Dead stock', value: formatNumber(s.deadStock), icon: PackageX, tone: 'amber', hint: 'no sales in period' },
        ],
        charts: [
          { title: 'Top products by revenue', span: 3, node: <BarsChart data={(d?.rows || []).slice(0, 10)} xKey="name" series={[{ key: 'revenue', label: 'Revenue' }, { key: 'profit', label: 'Profit' }]} format={money} horizontal height={380} /> },
        ],
        table: {
          title: 'Product performance',
          rows: (d?.rows || []).map((r) => ({ ...r, id: r.productId })),
          searchKeys: ['name', 'sku'],
          initialSort: 'revenue',
          initialDir: 'desc',
          columns: [
            { key: 'name', header: 'Product', sortable: true, render: (r) => <Link to={`/app/products/${r.productId}`} className={linkCls}>{r.name}</Link> },
            { key: 'sku', header: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
            { key: 'qty', header: 'Qty sold', align: 'right', sortable: true, render: (r) => `${formatNumber(r.qty, 2)}${['kg', 'g', 'l'].includes(r.unit) ? ` ${r.unit}` : ''}` },
            { key: 'orders', header: 'Orders', align: 'right', sortable: true },
            { key: 'revenue', header: 'Revenue', align: 'right', sortable: true, render: (r) => money(r.revenue) },
            { key: 'cost', header: 'Cost', align: 'right', render: (r) => money(r.cost) },
            { key: 'profit', header: 'Profit', align: 'right', sortable: true, render: (r) => money(r.profit) },
            { key: 'margin', header: 'Margin', align: 'right', sortable: true, render: (r) => `${r.margin}%` },
          ],
        },
        extra: d?.deadStock?.length ? { title: 'Dead stock', subtitle: 'Active products with no sales in this period', rows: d.deadStock } : null,
      };

    case 'branches':
      return {
        stats: [
          { label: 'Branches', value: formatNumber(s.branches), icon: Building2 },
          { label: 'Revenue', value: money(s.revenue), icon: CircleDollarSign, tone: 'green' },
          { label: 'Orders', value: formatNumber(s.orders), icon: Receipt, tone: 'blue' },
          { label: 'Top branch', value: s.best, icon: TrendingUp, tone: 'amber' },
        ],
        charts: [{ title: 'Branch comparison', subtitle: 'Revenue, profit and expenses', span: 3, node: <BarsChart data={d?.rows || []} xKey="name" series={[{ key: 'revenue', label: 'Revenue' }, { key: 'profit', label: 'Gross profit' }, { key: 'expenses', label: 'Expenses' }]} format={money} /> }],
        table: {
          title: 'Branch performance',
          rows: (d?.rows || []).map((r) => ({ ...r, id: r.branchId })),
          searchKeys: ['name'],
          initialSort: 'revenue',
          initialDir: 'desc',
          columns: [
            { key: 'name', header: 'Branch', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.name}</span> },
            { key: 'orders', header: 'Orders', align: 'right', sortable: true },
            { key: 'revenue', header: 'Revenue', align: 'right', sortable: true, render: (r) => money(r.revenue) },
            { key: 'avgOrder', header: 'Avg order', align: 'right', sortable: true, render: (r) => money(r.avgOrder) },
            { key: 'profit', header: 'Gross profit', align: 'right', sortable: true, render: (r) => money(r.profit) },
            { key: 'expenses', header: 'Expenses', align: 'right', sortable: true, render: (r) => money(r.expenses) },
            { key: 'net', header: 'Net', align: 'right', sortable: true, render: (r) => <span className={r.net < 0 ? 'font-medium text-red-600' : 'font-medium text-emerald-600'}>{money(r.net)}</span> },
          ],
        },
      };

    case 'payments':
      return {
        stats: [
          { label: 'Transactions', value: formatNumber(s.transactions), icon: Receipt },
          { label: 'Collected', value: money(s.collected), icon: Banknote, tone: 'green' },
          { label: 'Outstanding', value: money(s.outstanding), icon: AlertTriangle, tone: s.outstanding > 0 ? 'red' : 'slate' },
          { label: 'Refunds', value: money(s.refunds), icon: Undo2, tone: 'amber' },
        ],
        charts: [
          { title: 'Payment methods', subtitle: 'Share of amount', span: 2, node: <DonutChart data={(d?.rows || []).map((r) => ({ name: methodLabel(r.method), value: r.amount }))} format={money} height={240} /> },
          { title: 'Transactions by method', node: <BarsChart data={(d?.rows || []).map((r) => ({ name: methodLabel(r.method), count: r.count }))} series={[{ key: 'count', label: 'Transactions' }]} format={(v) => formatNumber(v)} height={240} /> },
        ],
        table: {
          title: 'Payment method summary',
          rows: (d?.rows || []).map((r) => ({ ...r, id: r.method, label: methodLabel(r.method) })),
          searchKeys: ['label'],
          initialSort: 'amount',
          initialDir: 'desc',
          columns: [
            { key: 'label', header: 'Method', sortable: true, render: (r) => <span className="font-medium text-slate-900 dark:text-white">{r.label}</span> },
            { key: 'count', header: 'Transactions', align: 'right', sortable: true },
            { key: 'amount', header: 'Amount', align: 'right', sortable: true, render: (r) => money(r.amount) },
            { key: 'avg', header: 'Average', align: 'right', render: (r) => money(r.count ? r.amount / r.count : 0), csv: (r) => (r.count ? (r.amount / r.count).toFixed(2) : 0) },
          ],
        },
        extra: d?.refunds?.length ? { title: 'Refunds in period', rows: d.refunds, refunds: true } : null,
      };

    default:
      return { stats: [], charts: [], table: { title: '', rows: [], columns: [], searchKeys: [] } };
  }
}

function inventoryTable(d, money) {
  return {
    title: 'Stock by product',
    rows: d?.rows || [],
    searchKeys: ['name', 'sku', 'category'],
    initialSort: 'name',
    initialDir: 'asc',
    columns: [
      { key: 'name', header: 'Product', sortable: true, render: (r) => <Link to={`/app/products/${r.id}`} className={linkCls}>{r.name}</Link> },
      { key: 'sku', header: 'SKU', render: (r) => <span className="font-mono text-xs">{r.sku}</span> },
      { key: 'category', header: 'Category', sortable: true },
      { key: 'qty', header: 'On hand', align: 'right', sortable: true, render: (r) => `${formatNumber(r.qty, 2)} ${r.unit}`, csv: (r) => r.qty },
      { key: 'minStock', header: 'Min', align: 'right' },
      { key: 'costValue', header: 'Cost value', align: 'right', sortable: true, render: (r) => money(r.costValue) },
      { key: 'retailValue', header: 'Retail value', align: 'right', sortable: true, render: (r) => money(r.retailValue) },
      { key: 'status', header: 'Status', sortable: true, render: (r) => <Badge tone={stockTone(r.status)} dot>{r.status}</Badge> },
    ],
  };
}

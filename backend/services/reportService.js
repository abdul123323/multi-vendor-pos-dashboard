import { startOfDay, endOfDay, subDays, parseISO, eachDayOfInterval, format, differenceInCalendarDays, isAfter } from 'date-fns';
import { Sale, Return, Product, Branch, Category, Customer, Expense, ExpenseCategory, Purchase } from '../models/index.js';
import { round2 } from '../utils/helpers.js';
import { AppError, unprocessable } from '../utils/AppError.js';
import { toApi } from '../utils/query.js';

/**
 * Dashboard + report aggregation. Everything is computed from the tenant's real
 * database records for the requested date range / branch.
 */
const iso = (d) => (d instanceof Date ? d.toISOString() : String(d));
const saleNet = (s) => s.total - (s.refundedTotal || 0);
const saleCost = (s) => s.items.reduce((a, i) => a + i.costPrice * (i.qty - (i.returnedQty || 0)), 0);
const saleRevenueExTax = (s) => {
  const ratio = s.subtotal ? (s.subtotal - s.discountTotal) / s.subtotal : 1;
  return s.items.reduce((a, i) => a + i.price * (i.qty - (i.returnedQty || 0)) * ratio, 0);
};
const sumBy = (arr, fn) => round2(arr.reduce((a, x) => a + (Number(fn(x)) || 0), 0));
const pct = (cur, prev) => (prev ? round2(((cur - prev) / Math.abs(prev)) * 100) : cur ? 100 : 0);
const isWeight = (u) => ['kg', 'g', 'l'].includes(u);

function parseRange({ from, to } = {}) {
  const toD = to ? endOfDay(parseISO(to)) : endOfDay(new Date());
  const fromD = from ? startOfDay(parseISO(from)) : startOfDay(subDays(toD, 29));
  if (Number.isNaN(+toD) || Number.isNaN(+fromD)) throw unprocessable('Invalid date range');
  if (fromD > toD) throw unprocessable('"from" must not be after "to"');
  return { fromD, toD };
}

async function context(businessId, params = {}) {
  const { fromD, toD } = parseRange(params);
  const branchId = params.branchId && params.branchId !== 'all' ? params.branchId : null;
  const bf = branchId ? { branchId } : {};
  const span = differenceInCalendarDays(toD, fromD) + 1;
  const prevFrom = subDays(fromD, span);
  const [sales, prevSales, products, branches, categories, customerCount] = await Promise.all([
    Sale.find({ businessId, ...bf, createdAt: { $gte: fromD, $lte: toD } }).sort('-createdAt').lean(),
    Sale.find({ businessId, ...bf, createdAt: { $gte: prevFrom, $lt: fromD } }).select('total subtotal discountTotal refundedTotal items createdAt').lean(),
    Product.find({ businessId, status: { $ne: 'archived' } }).lean(),
    Branch.find({ businessId }).lean(),
    Category.find({ businessId }).lean(),
    Customer.countDocuments({ businessId }),
  ]);
  return { businessId, fromD, toD, branchId, bf, sales: sales.map(toApi), prevSales, products: products.map(toApi), branches: branches.map(toApi), categories: categories.map(toApi), customerCount };
}

function dailySeries(sales, fromD, toD, extra = {}) {
  const days = eachDayOfInterval({ start: fromD, end: isAfter(toD, new Date()) ? new Date() : toD });
  const map = Object.fromEntries(days.map((d) => [format(d, 'yyyy-MM-dd'), { date: format(d, 'yyyy-MM-dd'), label: format(d, 'dd MMM'), revenue: 0, orders: 0, profit: 0, cost: 0, expenses: 0 }]));
  sales.forEach((s) => {
    const m = map[format(new Date(s.createdAt), 'yyyy-MM-dd')];
    if (!m) return;
    m.revenue += saleNet(s); m.orders += 1; m.cost += saleCost(s); m.profit += saleRevenueExTax(s) - saleCost(s);
  });
  (extra.expenses || []).forEach((e) => { const m = map[String(e.date).slice(0, 10)]; if (m) m.expenses += e.amount; });
  return Object.values(map).map((r) => ({ ...r, revenue: round2(r.revenue), profit: round2(r.profit), cost: round2(r.cost), expenses: round2(r.expenses), net: round2(r.profit - r.expenses) }));
}

function productPerformance(sales, products) {
  const map = {};
  sales.forEach((s) => {
    const ratio = s.subtotal ? (s.subtotal - s.discountTotal) / s.subtotal : 1;
    s.items.forEach((i) => {
      const q = i.qty - (i.returnedQty || 0);
      const m = (map[i.productId] ||= { productId: i.productId, name: String(i.name).split(' — ')[0], qty: 0, revenue: 0, cost: 0, orders: 0 });
      m.qty += q; m.revenue += i.price * q * ratio; m.cost += i.costPrice * q; m.orders += 1;
    });
  });
  return Object.values(map).map((m) => {
    const p = products.find((x) => x.id === m.productId);
    return { ...m, sku: p?.sku, unit: p?.unit, qty: round2(m.qty), revenue: round2(m.revenue), cost: round2(m.cost), profit: round2(m.revenue - m.cost), margin: m.revenue ? round2(((m.revenue - m.cost) / m.revenue) * 100) : 0 };
  }).sort((a, b) => b.revenue - a.revenue);
}

function paymentSummary(sales) {
  const map = {};
  sales.forEach((s) => (s.payments || []).forEach((p) => { const m = (map[p.method] ||= { method: p.method, amount: 0, count: 0 }); m.amount += p.amount; m.count += 1; }));
  sales.forEach((s) => { if (s.amountDue > 0) { const m = (map.credit ||= { method: 'credit', amount: 0, count: 0 }); m.amount += s.amountDue; m.count += 1; } });
  return Object.values(map).map((m) => ({ ...m, amount: round2(m.amount) })).sort((a, b) => b.amount - a.amount);
}

function branchPerformance(sales, branches) {
  return branches.map((b) => {
    const bs = sales.filter((s) => s.branchId === b.id);
    const revenue = bs.reduce((a, s) => a + saleNet(s), 0);
    const profit = bs.reduce((a, s) => a + saleRevenueExTax(s) - saleCost(s), 0);
    return { branchId: b.id, name: b.name, orders: bs.length, revenue: round2(revenue), profit: round2(profit), avgOrder: bs.length ? round2(revenue / bs.length) : 0 };
  }).sort((a, b) => b.revenue - a.revenue);
}

const stockFn = (branchId) => (p) => (branchId ? Number(p.stock?.[branchId] || 0) : Object.values(p.stock || {}).reduce((a, q) => a + Number(q || 0), 0));

export async function getDashboard(businessId, params = {}) {
  const ctx = await context(businessId, params);
  const { sales, prevSales, fromD, toD, products, branchId } = ctx;
  const totals = (list) => ({ sales: sumBy(list, (s) => s.subtotal - s.discountTotal), revenue: sumBy(list, saleNet), profit: sumBy(list, (s) => saleRevenueExTax(s) - saleCost(s)), orders: list.length });
  const cur = totals(sales); const prev = totals(prevSales);
  const stockOf = stockFn(branchId);
  const lowStock = products.filter((p) => p.status === 'active' && stockOf(p) <= (p.minStock || 0))
    .map((p) => ({ id: p.id, name: p.name, sku: p.sku, unit: p.unit, stock: round2(stockOf(p)), minStock: p.minStock })).sort((a, b) => a.stock - b.stock);
  return {
    range: { from: fromD.toISOString(), to: toD.toISOString() },
    kpis: {
      totalSales: cur.sales, totalRevenue: cur.revenue, totalProfit: cur.profit, totalOrders: cur.orders,
      totalProducts: products.length, totalCustomers: ctx.customerCount, avgOrderValue: cur.orders ? round2(cur.revenue / cur.orders) : 0,
      change: { sales: pct(cur.sales, prev.sales), revenue: pct(cur.revenue, prev.revenue), profit: pct(cur.profit, prev.profit), orders: pct(cur.orders, prev.orders) },
    },
    series: dailySeries(sales, fromD, toD),
    topProducts: productPerformance(sales, products).slice(0, 6),
    paymentSummary: paymentSummary(sales),
    branchPerformance: branchPerformance(sales, ctx.branches),
    recentTransactions: sales.slice(0, 8),
    lowStock,
  };
}

export async function getReport(businessId, type, params = {}) {
  const ctx = await context(businessId, params);
  const { sales, fromD, toD, products, branches, categories, branchId, bf } = ctx;
  const dateStr = (d) => format(d, 'yyyy-MM-dd');
  const stockOf = stockFn(branchId);
  const needExpenses = ['profit', 'expenses'].includes(type);
  const expenses = needExpenses ? (await Expense.find({ businessId, ...bf, date: { $gte: dateStr(fromD), $lte: dateStr(toD) } }).lean()).map(toApi) : [];
  const returns = ['sales', 'payments'].includes(type) ? (await Return.find({ businessId, ...bf, createdAt: { $gte: fromD, $lte: toD } }).lean()).map(toApi) : [];

  switch (type) {
    case 'sales':
      return {
        summary: { orders: sales.length, gross: sumBy(sales, (s) => s.subtotal), discounts: sumBy(sales, (s) => s.discountTotal), tax: sumBy(sales, (s) => s.taxTotal), revenue: sumBy(sales, saleNet), refunds: sumBy(returns, (r) => r.refundAmount), avgOrder: sales.length ? round2(sumBy(sales, saleNet) / sales.length) : 0 },
        series: dailySeries(sales, fromD, toD), rows: sales,
      };
    case 'profit': {
      const revenue = sumBy(sales, saleRevenueExTax); const cogs = sumBy(sales, saleCost); const exp = sumBy(expenses, (e) => e.amount);
      return { summary: { revenue, cogs, grossProfit: round2(revenue - cogs), expenses: exp, netProfit: round2(revenue - cogs - exp), margin: revenue ? round2(((revenue - cogs) / revenue) * 100) : 0 }, series: dailySeries(sales, fromD, toD, { expenses }) };
    }
    case 'purchases': {
      const purchases = (await Purchase.find({ businessId, ...bf, createdAt: { $gte: fromD, $lte: toD }, status: { $ne: 'cancelled' } }).sort('-createdAt').lean()).map(toApi);
      const bySupplier = {};
      purchases.forEach((p) => { const m = (bySupplier[p.supplierId] ||= { supplier: p.supplierName, orders: 0, total: 0, paid: 0 }); m.orders += 1; m.total += p.total; m.paid += p.paidAmount; });
      return {
        summary: { orders: purchases.length, total: sumBy(purchases, (p) => p.total), paid: sumBy(purchases, (p) => p.paidAmount), due: sumBy(purchases, (p) => p.total - p.paidAmount) },
        bySupplier: Object.values(bySupplier).map((s) => ({ ...s, total: round2(s.total), paid: round2(s.paid), due: round2(s.total - s.paid) })).sort((a, b) => b.total - a.total),
        rows: purchases,
      };
    }
    case 'inventory':
    case 'valuation': {
      const rows = products.map((p) => {
        const qty = round2(stockOf(p)); const cat = categories.find((c) => c.id === p.categoryId);
        return { id: p.id, name: p.name, sku: p.sku, unit: p.unit, category: cat?.name || '—', qty, minStock: p.minStock, costPrice: p.costPrice, sellingPrice: p.sellingPrice, costValue: round2(qty * p.costPrice), retailValue: round2(qty * p.sellingPrice), status: qty <= 0 ? 'Out of stock' : qty <= p.minStock ? 'Low stock' : 'In stock' };
      });
      const byCategory = {};
      rows.forEach((r) => { const m = (byCategory[r.category] ||= { category: r.category, qty: 0, costValue: 0, retailValue: 0, products: 0 }); m.products += 1; m.qty += r.qty; m.costValue += r.costValue; m.retailValue += r.retailValue; });
      return {
        summary: { products: rows.length, units: sumBy(rows, (r) => (isWeight(r.unit) ? 0 : r.qty)), costValue: sumBy(rows, (r) => r.costValue), retailValue: sumBy(rows, (r) => r.retailValue), lowStock: rows.filter((r) => r.status === 'Low stock').length, outOfStock: rows.filter((r) => r.status === 'Out of stock').length },
        byCategory: Object.values(byCategory).map((c) => ({ ...c, costValue: round2(c.costValue), retailValue: round2(c.retailValue), potentialProfit: round2(c.retailValue - c.costValue) })),
        byBranch: branches.map((b) => ({ branch: b.name, costValue: round2(products.reduce((a, p) => a + Number(p.stock?.[b.id] || 0) * p.costPrice, 0)), retailValue: round2(products.reduce((a, p) => a + Number(p.stock?.[b.id] || 0) * p.sellingPrice, 0)) })),
        rows,
      };
    }
    case 'expenses': {
      const expCats = (await ExpenseCategory.find({ businessId }).lean()).map(toApi);
      const byCat = expCats.map((c) => ({ category: c.name, amount: sumBy(expenses.filter((e) => e.categoryId === c.id), (e) => e.amount), count: expenses.filter((e) => e.categoryId === c.id).length })).filter((c) => c.count).sort((a, b) => b.amount - a.amount);
      const total = sumBy(expenses, (e) => e.amount);
      return {
        summary: { total, count: expenses.length, avg: expenses.length ? round2(total / expenses.length) : 0, topCategory: byCat[0]?.category || '—' },
        byCategory: byCat, series: dailySeries([], fromD, toD, { expenses }),
        rows: expenses.map((e) => ({ ...e, category: expCats.find((c) => c.id === e.categoryId)?.name || '—', branch: branches.find((b) => b.id === e.branchId)?.name || '—' })).sort((a, b) => String(b.date).localeCompare(String(a.date))),
      };
    }
    case 'customers': {
      const customers = (await Customer.find({ businessId }).lean()).map(toApi);
      const rows = customers.map((c) => {
        const cs = sales.filter((s) => s.customerId === c.id);
        return { id: c.id, name: c.name, phone: c.phone, orders: cs.length, spent: sumBy(cs, saleNet), avgOrder: cs.length ? round2(sumBy(cs, saleNet) / cs.length) : 0, balance: c.balance || 0, lastPurchase: cs.length ? iso(cs[0].createdAt) : null };
      }).sort((a, b) => b.spent - a.spent);
      return {
        summary: { customers: customers.length, active: rows.filter((r) => r.orders).length, receivables: sumBy(customers, (c) => Math.max(0, c.balance || 0)), walkInRevenue: sumBy(sales.filter((s) => !s.customerId), saleNet), registeredRevenue: sumBy(sales.filter((s) => s.customerId), saleNet) },
        rows,
      };
    }
    case 'products': {
      const rows = productPerformance(sales, products); const sold = new Set(rows.map((r) => r.productId));
      const dead = products.filter((p) => !sold.has(p.id));
      return { summary: { productsSold: rows.length, unitsSold: sumBy(rows, (r) => (isWeight(r.unit) ? 0 : r.qty)), revenue: sumBy(rows, (r) => r.revenue), profit: sumBy(rows, (r) => r.profit), deadStock: dead.length }, rows, deadStock: dead.map((p) => ({ id: p.id, name: p.name, sku: p.sku, stock: stockOf(p) })) };
    }
    case 'branches': {
      const exp = (await Expense.find({ businessId, date: { $gte: dateStr(fromD), $lte: dateStr(toD) } }).lean()).map(toApi);
      const rows = branchPerformance(sales, branches).map((b) => ({ ...b, expenses: sumBy(exp.filter((e) => e.branchId === b.branchId), (e) => e.amount) })).map((b) => ({ ...b, net: round2(b.profit - b.expenses) }));
      return { summary: { branches: branches.length, revenue: sumBy(rows, (r) => r.revenue), orders: sumBy(rows, (r) => r.orders), best: rows[0]?.name || '—' }, rows };
    }
    case 'payments':
      return { summary: { transactions: sales.length, collected: sumBy(sales, (s) => s.amountPaid - (s.change || 0)), outstanding: sumBy(sales, (s) => s.amountDue || 0), refunds: sumBy(returns, (r) => r.refundAmount) }, rows: paymentSummary(sales), refunds: returns };
    default: throw new AppError(`Unknown report type "${type}"`, 404, { code: 'NOT_FOUND' });
  }
}

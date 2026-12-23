// Runs the real dashboard/report aggregation code against the demo dataset with the Mongoose
// queries stubbed in memory (no database needed). Verifies shapes, totals and tenant filtering.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../models/index.js';

const { buildSeed } = await import('../../src/mock-data/index.js');
const seed = buildSeed();
const BIZ = 'biz_techzone';

const toDoc = (r) => { const { id, ...rest } = r; const d = { _id: id, ...rest }; ['createdAt', 'updatedAt'].forEach((f) => { if (typeof d[f] === 'string') d[f] = new Date(d[f]); }); return d; };
const matches = (doc, filter) => Object.entries(filter).every(([k, v]) => {
  const val = doc[k];
  if (v && typeof v === 'object' && !(v instanceof Date)) {
    if ('$gte' in v && !(val >= v.$gte)) return false;
    if ('$lte' in v && !(val <= v.$lte)) return false;
    if ('$lt' in v && !(val < v.$lt)) return false;
    if ('$ne' in v && val === v.$ne) return false;
    if ('$gt' in v && !(val > v.$gt)) return false;
    return true;
  }
  return val === v;
});
const stub = (Model, rows) => {
  const docs = rows.map(toDoc);
  Model.find = (filter = {}) => {
    let out = docs.filter((d) => matches(d, filter));
    const q = { sort(s) { const k = String(s).replace('-', ''); const dir = String(s).startsWith('-') ? -1 : 1; out = [...out].sort((a, b) => (a[k] > b[k] ? 1 : -1) * dir); return q; }, select() { return q; }, lean() { return q; }, then(res, rej) { return Promise.resolve(out).then(res, rej); } };
    return q;
  };
  Model.countDocuments = async (filter = {}) => docs.filter((d) => matches(d, filter)).length;
};
stub(M.Sale, seed.sales); stub(M.Return, seed.returns); stub(M.Product, seed.products); stub(M.Branch, seed.branches);
stub(M.Category, seed.categories); stub(M.Customer, seed.customers); stub(M.Expense, seed.expenses); stub(M.ExpenseCategory, seed.expenseCategories);
stub(M.Purchase, seed.purchases);

const { getDashboard, getReport } = await import('../services/reportService.js');
const range = { from: '2000-01-01', to: '2099-12-31' };

test('dashboard KPIs equal the sums of the underlying records', async () => {
  const d = await getDashboard(BIZ, range);
  const sales = seed.sales.filter((s) => s.businessId === BIZ);
  const revenue = sales.reduce((a, s) => a + s.total - (s.refundedTotal || 0), 0);
  assert.equal(d.kpis.totalOrders, sales.length);
  assert.ok(Math.abs(d.kpis.totalRevenue - revenue) < 0.05, `${d.kpis.totalRevenue} vs ${revenue}`);
  assert.equal(d.kpis.totalProducts, seed.products.filter((p) => p.businessId === BIZ && p.status !== 'archived').length);
  assert.equal(d.kpis.totalCustomers, seed.customers.filter((c) => c.businessId === BIZ).length);
  assert.equal(d.recentTransactions.length, 8);
  assert.ok(d.topProducts.length > 0 && d.topProducts[0].revenue >= d.topProducts.at(-1).revenue);
  assert.ok(d.series.length > 1);
  assert.ok(d.branchPerformance.every((b) => seed.branches.find((x) => x.id === b.branchId).businessId === BIZ));
});

test('another tenant never leaks into the numbers', async () => {
  const a = await getDashboard('biz_techzone', range);
  const other = seed.businesses.find((b) => b.id !== BIZ).id;
  const b = await getDashboard(other, range);
  assert.notEqual(a.kpis.totalOrders, b.kpis.totalOrders);
  assert.equal(b.kpis.totalOrders, seed.sales.filter((s) => s.businessId === other).length);
});

test('branch filter narrows results', async () => {
  const br = seed.branches.find((b) => b.businessId === BIZ).id;
  const d = await getDashboard(BIZ, { ...range, branchId: br });
  assert.equal(d.kpis.totalOrders, seed.sales.filter((s) => s.businessId === BIZ && s.branchId === br).length);
});

test('every report type returns data without throwing', async () => {
  for (const type of ['sales', 'profit', 'purchases', 'inventory', 'valuation', 'expenses', 'customers', 'products', 'branches', 'payments']) {
    const r = await getReport(BIZ, type, range);
    assert.ok(r && typeof r === 'object', type);
    assert.ok(r.summary || r.series, `${type} has a summary or series`);
  }
  await assert.rejects(() => getReport(BIZ, 'nonsense', range), /Unknown report type/);
  await assert.rejects(() => getDashboard(BIZ, { from: '2026-02-02', to: '2026-01-01' }), /must not be after/);
});

test('inventory valuation matches stock x price', async () => {
  const r = await getReport(BIZ, 'valuation', range);
  const prods = seed.products.filter((p) => p.businessId === BIZ && p.status !== 'archived');
  const cost = prods.reduce((a, p) => a + Object.values(p.stock || {}).reduce((x, q) => x + q, 0) * p.costPrice, 0);
  assert.ok(Math.abs(r.summary.costValue - cost) < 0.5, `${r.summary.costValue} vs ${cost}`);
});

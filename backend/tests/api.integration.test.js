// Integration tests: real HTTP requests against the Express app and a real MongoDB.
// Needs TEST_MONGODB_URI, or downloads an in-memory MongoDB replica set (mongodb-memory-server).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startDb, startServer } from './helpers.js';

let db; let api; let call;
const T = {}; // tokens
const ID = {}; // created ids

before(async () => {
  db = await startDb();
  ({ User, SystemSettings } = await import('../models/index.js'));
  const { hashPassword } = await import('../utils/password.js');
  const conn = (await import('mongoose')).default.connection;
  if (process.env.TEST_MONGODB_URI && !/test/i.test(conn.name)) throw new Error(`Refusing to wipe database "${conn.name}": the TEST_MONGODB_URI database name must contain "test"`);
  await conn.dropDatabase();
  await SystemSettings.create({ _id: 'system' });
  await User.create({ name: 'Root', email: 'root@test.io', password: await hashPassword('secret123'), role: 'super_admin' });
  api = await startServer(); call = api.call;
});
let User; let SystemSettings;
after(async () => { await api?.close(); await db?.stop(); });

const login = async (email, password) => (await call('POST', '/auth/login', { body: { email, password } }));

test('auth: wrong password is rejected, correct login returns user + token and never the password', async () => {
  assert.equal((await login('root@test.io', 'bad')).status, 401);
  const r = await login('root@test.io', 'secret123');
  assert.equal(r.status, 200); assert.ok(r.data.accessToken); assert.equal(r.data.user.password, undefined);
  T.root = r.data.accessToken;
  const me = await call('GET', '/auth/me', { token: T.root });
  assert.equal(me.data.email, 'root@test.io');
});

test('super admin creates two businesses (tenants) with owners', async () => {
  for (const [k, name] of [['a', 'Alpha Mart'], ['b', 'Beta Electronics']]) {
    const r = await call('POST', '/admin/businesses', { token: T.root, body: { name, type: k === 'a' ? 'grocery' : 'electronics', email: `${k}@biz.io`, taxRate: 10, currency: 'USD', owner: { name: `Owner ${k}`, email: `owner-${k}@biz.io`, password: 'owner123' } } });
    assert.equal(r.status, 201, JSON.stringify(r));
    ID[`biz${k}`] = r.data.id;
    const l = await login(`owner-${k}@biz.io`, 'owner123');
    assert.equal(l.status, 200); T[k] = l.data.accessToken; ID[`user${k}`] = l.data.user.id;
  }
  const dup = await call('POST', '/admin/businesses', { token: T.root, body: { name: 'X', type: 'general', owner: { name: 'D', email: 'owner-a@biz.io', password: 'owner123' } } });
  assert.equal(dup.status, 422);
});

test('RBAC: business users cannot reach admin routes; super admin cannot read tenant data', async () => {
  assert.equal((await call('GET', '/admin/businesses', { token: T.a })).status, 403);
  assert.equal((await call('GET', '/products', { token: T.root })).status, 403);
  const list = await call('GET', '/admin/businesses', { token: T.root });
  assert.equal(list.status, 200); assert.equal(list.data.length, 2);
  const stats = await call('GET', '/admin/businesses/stats', { token: T.root });
  assert.equal(stats.data.totalBusinesses, 2);
});

test('catalogue: categories + products CRUD, SKU uniqueness, validation', async () => {
  const br = await call('GET', '/branches', { token: T.a });
  assert.equal(br.status, 200); ID.branchA = br.data[0].id;
  const cat = await call('POST', '/categories', { token: T.a, body: { name: 'Drinks' } });
  assert.equal(cat.status, 201); ID.catA = cat.data.id;
  const bad = await call('POST', '/products', { token: T.a, body: { name: '' } });
  assert.equal(bad.status, 422); assert.ok(bad.errors);
  const p = await call('POST', '/products', { token: T.a, body: { name: 'Cola 1L', sku: 'COLA-1', barcode: '111222333', categoryId: ID.catA, costPrice: 1, sellingPrice: 2, unit: 'pcs', minStock: 5, openingStock: { branchId: ID.branchA, qty: 20 } } });
  assert.equal(p.status, 201, JSON.stringify(p)); ID.prod = p.data.id;
  assert.equal(p.data.stock[ID.branchA], 20);
  const dup = await call('POST', '/products', { token: T.a, body: { name: 'Cola copy', sku: 'cola-1', costPrice: 1, sellingPrice: 2 } });
  assert.equal(dup.status, 422);
  const upd = await call('PUT', `/products/${ID.prod}`, { token: T.a, body: { sellingPrice: 2.5, stock: { [ID.branchA]: 9999 } } });
  assert.equal(upd.data.sellingPrice, 2.5); assert.equal(upd.data.stock[ID.branchA], 20, 'stock must not be editable through product update');
  const found = await call('GET', '/products?limit=5&search=cola', { token: T.a });
  assert.equal(found.data.length, 1); assert.equal(found.meta.total, 1);
  const lookup = await call('GET', '/products/lookup/111222333', { token: T.a });
  assert.equal(lookup.data.product.id, ID.prod);
});

test('tenant isolation: business B cannot see, read or change business A data', async () => {
  assert.equal((await call('GET', '/products', { token: T.b })).data.length, 0);
  assert.equal((await call('GET', `/products/${ID.prod}`, { token: T.b })).status, 404);
  assert.equal((await call('PUT', `/products/${ID.prod}`, { token: T.b, body: { name: 'hacked' } })).status, 404);
  assert.equal((await call('DELETE', `/products/${ID.prod}`, { token: T.b })).status, 404);
  const sale = await call('POST', '/sales', { token: T.b, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 1 }], payments: [{ method: 'cash', amount: 100 }] } });
  assert.ok([404, 422].includes(sale.status));
});

test('checkout: server prices the cart, stock drops, invoice numbers increase, customer balance on credit', async () => {
  const cust = await call('POST', '/customers', { token: T.a, body: { name: 'Ali', phone: '0300' } });
  ID.cust = cust.data.id;
  const s1 = await call('POST', '/sales', { token: T.a, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 4, price: 0.01 }], payments: [{ method: 'cash', amount: 20 }] } });
  assert.equal(s1.status, 201, JSON.stringify(s1)); ID.sale = s1.data.id;
  assert.equal(s1.data.items[0].price, 2.5, 'client price must be ignored');
  assert.equal(s1.data.subtotal, 10); assert.equal(s1.data.taxTotal, 1); assert.equal(s1.data.total, 11); assert.equal(s1.data.change, 9);
  assert.equal((await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA], 16);
  const s2 = await call('POST', '/sales', { token: T.a, body: { branchId: ID.branchA, customerId: ID.cust, items: [{ productId: ID.prod, qty: 2 }], payments: [] } });
  assert.equal(s2.status, 201); assert.equal(s2.data.amountDue, 5.5); assert.equal(s2.data.paymentStatus, 'unpaid');
  assert.notEqual(s1.data.invoiceNo, s2.data.invoiceNo);
  assert.equal((await call('GET', `/customers/${ID.cust}`, { token: T.a })).data.balance, 5.5);
  const noCust = await call('POST', '/sales', { token: T.a, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 1 }], payments: [] } });
  assert.equal(noCust.status, 422); assert.equal(noCust.code, 'UNDERPAID');
  const pay = await call('POST', `/customers/${ID.cust}/payments`, { token: T.a, body: { amount: 5.5, method: 'cash' } });
  assert.equal(pay.data.balance, 0);
});

test('checkout: cannot oversell, concurrent sales never drive stock negative', async () => {
  const big = await call('POST', '/sales', { token: T.a, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 999 }], payments: [{ method: 'cash', amount: 99999 }] } });
  assert.equal(big.status, 422); assert.equal(big.code, 'INSUFFICIENT_STOCK');
  const before = (await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA]; // 14
  const attempts = await Promise.all(Array.from({ length: 8 }, () => call('POST', '/sales', { token: T.a, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 3 }], payments: [{ method: 'cash', amount: 100 }] } })));
  const okCount = attempts.filter((r) => r.status === 201).length;
  const left = (await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA];
  assert.equal(okCount, Math.floor(before / 3)); assert.equal(left, before - okCount * 3); assert.ok(left >= 0);
  const invoices = attempts.filter((r) => r.status === 201).map((r) => r.data.invoiceNo);
  assert.equal(new Set(invoices).size, invoices.length, 'invoice numbers must be unique');
});

test('returns: restock + refund, cannot return more than sold', async () => {
  const before = (await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA];
  const r = await call('POST', `/sales/${ID.sale}/returns`, { token: T.a, body: { items: [{ productId: ID.prod, qty: 1 }], refundMethod: 'cash', reason: 'Damaged box', restock: true } });
  assert.equal(r.status, 201, JSON.stringify(r)); assert.equal(r.data.refundAmount, 2.75);
  assert.equal((await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA], before + 1);
  const over = await call('POST', `/sales/${ID.sale}/returns`, { token: T.a, body: { items: [{ productId: ID.prod, qty: 10 }], refundMethod: 'cash' } });
  assert.equal(over.status, 422);
  const sale = await call('GET', `/sales/${ID.sale}`, { token: T.a });
  assert.equal(sale.data.status, 'partially_returned'); assert.equal(sale.data.returns.length, 1);
});

test('inventory: stock in/out/adjust writes movements; transfers need a second branch', async () => {
  const inn = await call('POST', '/inventory/adjust', { token: T.a, body: { productId: ID.prod, branchId: ID.branchA, direction: 'in', qty: 10, kind: 'stock', reason: 'Delivery' } });
  assert.equal(inn.status, 201, JSON.stringify(inn));
  const out = await call('POST', '/inventory/adjust', { token: T.a, body: { productId: ID.prod, branchId: ID.branchA, direction: 'out', qty: 2, reason: 'Damaged' } });
  assert.equal(out.status, 201);
  const tooMuch = await call('POST', '/inventory/adjust', { token: T.a, body: { productId: ID.prod, branchId: ID.branchA, direction: 'out', qty: 100000 } });
  assert.equal(tooMuch.status, 422);
  const mv = await call('GET', `/inventory/movements?productId=${ID.prod}`, { token: T.a });
  assert.ok(mv.data.some((m) => m.type === 'stock_in') && mv.data.some((m) => m.type === 'adjustment_out') && mv.data.some((m) => m.type === 'sale'));
  const b2 = await call('POST', '/branches', { token: T.a, body: { name: 'Second', code: 'a-02' } });
  assert.equal(b2.status, 201);
  const trf = await call('POST', '/inventory/transfer', { token: T.a, body: { fromBranchId: ID.branchA, toBranchId: b2.data.id, items: [{ productId: ID.prod, qty: 3 }] } });
  assert.equal(trf.status, 201, JSON.stringify(trf));
  const p = (await call('GET', `/products/${ID.prod}`, { token: T.a })).data;
  assert.equal(p.stock[b2.data.id], 3);
});

test('purchases: create, partial receive raises stock, payment reduces supplier balance', async () => {
  const sup = await call('POST', '/suppliers', { token: T.a, body: { name: 'Fresh Co' } });
  assert.equal(sup.status, 201);
  const po = await call('POST', '/purchases', { token: T.a, body: { supplierId: sup.data.id, branchId: ID.branchA, items: [{ productId: ID.prod, qty: 10, cost: 1 }], taxRate: 0, shipping: 0 } });
  assert.equal(po.status, 201, JSON.stringify(po)); assert.equal(po.data.total, 10); assert.match(po.data.poNumber, /^PO-/);
  assert.equal((await call('GET', `/suppliers/${sup.data.id}`, { token: T.a })).data.balance, 10);
  const stock0 = (await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA];
  const rec = await call('POST', `/purchases/${po.data.id}/receive`, { token: T.a, body: { items: [{ productId: ID.prod, qty: 4 }] } });
  assert.equal(rec.status, 200, JSON.stringify(rec)); assert.equal(rec.data.status, 'partial');
  assert.equal((await call('GET', `/products/${ID.prod}`, { token: T.a })).data.stock[ID.branchA], stock0 + 4);
  assert.equal((await call('POST', `/purchases/${po.data.id}/receive`, { token: T.a, body: { items: [{ productId: ID.prod, qty: 7 }] } })).status, 422);
  const done = await call('POST', `/purchases/${po.data.id}/receive`, { token: T.a, body: { items: [{ productId: ID.prod, qty: 6 }] } });
  assert.equal(done.data.status, 'received');
  const pay = await call('POST', `/purchases/${po.data.id}/payments`, { token: T.a, body: { amount: 10, method: 'bank' } });
  assert.equal(pay.data.paymentStatus, 'paid');
  assert.equal((await call('GET', `/suppliers/${sup.data.id}`, { token: T.a })).data.balance, 0);
});

test('employees + role permissions: cashier can sell but not manage products or see reports', async () => {
  const e = await call('POST', '/employees', { token: T.a, body: { name: 'Cathy', email: 'cathy@biz.io', password: 'cash123', role: 'cashier', branchId: ID.branchA } });
  assert.equal(e.status, 201); assert.equal(e.data.password, undefined);
  assert.equal((await call('POST', '/employees', { token: T.a, body: { name: 'Dup', email: 'cathy@biz.io', password: 'cash123', role: 'cashier' } })).status, 422);
  T.cashier = (await login('cathy@biz.io', 'cash123')).data.accessToken;
  assert.equal((await call('GET', '/products', { token: T.cashier })).status, 200);
  assert.equal((await call('POST', '/products', { token: T.cashier, body: { name: 'x', sku: 'x', costPrice: 1, sellingPrice: 2 } })).status, 403);
  assert.equal((await call('GET', '/reports/dashboard', { token: T.cashier })).status, 403);
  assert.equal((await call('GET', '/employees', { token: T.cashier })).status, 403);
  const sale = await call('POST', '/sales', { token: T.cashier, body: { branchId: ID.branchA, items: [{ productId: ID.prod, qty: 1 }], payments: [{ method: 'cash', amount: 5 }] } });
  assert.equal(sale.status, 201);
  assert.equal((await call('DELETE', `/employees/${ID.usera}`, { token: T.a })).status, 422, 'owner cannot delete self / last owner');
  assert.equal((await call('PUT', `/employees/${e.data.id}`, { token: T.a, body: { status: 'inactive' } })).status, 200);
  assert.equal((await login('cathy@biz.io', 'cash123')).status, 403);
});

test('dashboard + reports are computed from real records', async () => {
  const d = await call('GET', '/reports/dashboard', { token: T.a });
  assert.equal(d.status, 200);
  const sales = (await call('GET', '/sales', { token: T.a })).data;
  assert.equal(d.data.kpis.totalOrders, sales.length);
  const net = sales.reduce((a, s) => a + s.total - (s.refundedTotal || 0), 0);
  assert.ok(Math.abs(d.data.kpis.totalRevenue - net) < 0.01);
  assert.equal(d.data.kpis.totalProducts, 1); assert.ok(Array.isArray(d.data.series) && d.data.series.length > 0);
  assert.equal(d.data.topProducts[0].productId, ID.prod);
  const other = await call('GET', '/reports/dashboard', { token: T.b });
  assert.equal(other.data.kpis.totalOrders, 0, 'other tenant sees nothing');
  for (const type of ['sales', 'profit', 'purchases', 'inventory', 'valuation', 'expenses', 'customers', 'products', 'branches', 'payments']) {
    const r = await call('GET', `/reports/${type}`, { token: T.a });
    assert.equal(r.status, 200, `${type}: ${JSON.stringify(r)}`);
  }
  assert.equal((await call('GET', '/reports/nonsense', { token: T.a })).status, 404);
});

test('settings: update a section, invoice counter cannot go backwards; notifications derive from stock', async () => {
  const s = await call('PUT', '/settings/receipt', { token: T.a, body: { footer: 'Thanks!' } });
  assert.equal(s.data.receipt.footer, 'Thanks!');
  assert.equal((await call('PUT', '/settings/invoice', { token: T.a, body: { nextNumber: 1 } })).status, 422);
  assert.equal((await call('PUT', '/settings/bogus', { token: T.a, body: { a: 1 } })).status, 422);
  assert.equal((await call('GET', '/notifications', { token: T.a })).status, 200);
});

test('password: change + forgot/reset flow, old password stops working', async () => {
  const ch = await call('POST', '/auth/change-password', { token: T.b, body: { currentPassword: 'owner123', newPassword: 'newpass456' } });
  assert.equal(ch.status, 200);
  assert.equal((await login('owner-b@biz.io', 'owner123')).status, 401);
  assert.equal((await login('owner-b@biz.io', 'newpass456')).status, 200);
  const f = await call('POST', '/auth/forgot-password', { body: { email: 'owner-b@biz.io' } });
  assert.equal(f.status, 200); assert.ok(f.data.resetToken);
  assert.equal((await call('POST', '/auth/reset-password', { body: { token: f.data.resetToken, password: 'again789' } })).status, 200);
  assert.equal((await call('POST', '/auth/reset-password', { body: { token: f.data.resetToken, password: 'again789' } })).status, 400, 'token is single-use');
  assert.equal((await login('owner-b@biz.io', 'again789')).status, 200);
  const none = await call('POST', '/auth/forgot-password', { body: { email: 'ghost@nowhere.io' } });
  assert.equal(none.status, 200); assert.equal(none.data.resetToken, undefined);
});

test('deactivating a business blocks its users immediately', async () => {
  const fresh = (await login('owner-b@biz.io', 'again789')).data.accessToken; // earlier tokens were invalidated by the password change
  assert.equal((await call('GET', '/products', { token: T.b })).status, 401, 'old token dies after password change');
  const r = await call('PATCH', `/admin/businesses/${ID.bizb}/status`, { token: T.root, body: { status: 'inactive' } });
  assert.equal(r.status, 200);
  assert.equal((await call('GET', '/products', { token: fresh })).status, 403);
  assert.equal((await login('owner-b@biz.io', 'again789')).status, 403);
});

// Database-free tests: validators, permissions, pricing maths, auth guard and error format.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startServer } from './helpers.js';
import { calculateCart } from '../utils/pos.js';
import { hasPermission, ROLE_PERMISSIONS } from '../utils/permissions.js';
import { productRules } from '../validators/product.js';
import { validationResult } from 'express-validator';

const run = async (rules, body) => {
  const req = { body, query: {}, params: {}, headers: {}, cookies: {} };
  for (const r of rules) await r.run(req);
  return validationResult(req).array().map((e) => e.msg);
};

test('calculateCart: percent discount, exclusive tax', () => {
  const t = calculateCart([{ price: 100, qty: 2, taxRate: 10 }], { type: 'percent', value: 10 });
  assert.equal(t.subtotal, 200); assert.equal(t.discountTotal, 20); assert.equal(t.taxTotal, 18); assert.equal(t.total, 198);
});
test('calculateCart: fixed discount is capped at subtotal; tax-inclusive prices', () => {
  assert.equal(calculateCart([{ price: 10, qty: 1, taxRate: 0 }], { type: 'fixed', value: 50 }).total, 0);
  const t = calculateCart([{ price: 110, qty: 1, taxRate: 10 }], { type: 'percent', value: 0 }, { pricesIncludeTax: true });
  assert.equal(t.total, 110); assert.equal(t.taxTotal, 10);
});
test('permissions: cashier cannot manage products; owner can; override list wins', () => {
  assert.equal(hasPermission({ role: 'cashier' }, 'pos.use'), true);
  assert.equal(hasPermission({ role: 'cashier' }, 'products.manage'), false);
  assert.equal(hasPermission({ role: 'business_owner' }, 'settings.manage'), true);
  assert.equal(hasPermission({ role: 'cashier', permissions: ['reports.view'] }, 'reports.view'), true);
  assert.equal(hasPermission({ role: 'cashier', permissions: ['reports.view'] }, 'pos.use'), false);
  assert.ok(ROLE_PERMISSIONS.accountant.includes('reports.view'));
});
test('product validator: required fields, negative price, update is partial', async () => {
  const empty = await run(productRules(false), {});
  assert.ok(empty.some((m) => /name is required/i.test(m)));
  const neg = await run(productRules(false), { name: 'A', sku: 'A1', costPrice: 1, sellingPrice: -5 });
  assert.ok(neg.length > 0);
  assert.deepEqual(await run(productRules(true), {}), []);
});

test('HTTP: health, anonymous error format, protected routes need a token, bad token rejected', async () => {
  const { call, close } = await startServer();
  try {
    const health = await call('GET', '/health');
    assert.equal(health.status, 200); assert.equal(health.success, true);
    const nf = await call('GET', '/nope');
    assert.equal(nf.status, 401); assert.equal(nf.success, false); assert.ok(nf.message); // unknown API paths do not reveal themselves to anonymous callers
    for (const p of ['/products', '/sales', '/reports/dashboard', '/employees', '/admin/businesses', '/settings']) {
      const r = await call('GET', p);
      assert.equal(r.status, 401, `${p} should be 401 without token`);
    }
    assert.equal((await call('GET', '/auth/me', { token: 'garbage' })).status, 401);
  } finally { await close(); }
});
test('HTTP: login validation errors come back as 422 with field messages (no DB needed)', async () => {
  const { call, close } = await startServer();
  try {
    const r = await call('POST', '/auth/login', { body: { email: 'not-an-email' } });
    assert.equal(r.status, 422); assert.equal(r.success, false); assert.ok(r.errors);
  } finally { await close(); }
});

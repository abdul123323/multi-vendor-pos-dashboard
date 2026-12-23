/**
 * Loads the demo dataset (the same records the frontend used in mock mode) into MongoDB.
 *   npm run seed            -> only when the database is empty
 *   npm run seed -- --reset -> wipes the RetailPro collections first
 * Passwords are bcrypt-hashed here; the plaintext below only exists in the demo data file.
 */
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import * as M from '../models/index.js';
import { hashPassword } from '../utils/password.js';

const reset = process.argv.includes('--reset');
const validateOnly = process.argv.includes('--validate'); // no database: checks every demo record against the Mongoose schemas
const { buildSeed } = await import('../../src/mock-data/index.js');

const MAP = {
  plans: M.Plan, businesses: M.Business, branches: M.Branch, users: M.User, categories: M.Category, brands: M.Brand, products: M.Product,
  customers: M.Customer, suppliers: M.Supplier, expenseCategories: M.ExpenseCategory, expenses: M.Expense, batches: M.Batch, serials: M.Serial,
  movements: M.Movement, transfers: M.Transfer, sales: M.Sale, returns: M.Return, purchases: M.Purchase, customerPayments: M.CustomerPayment,
  supplierPayments: M.SupplierPayment, settings: M.Settings, systemSettings: M.SystemSettings,
};
const DATE_FIELDS = ['createdAt', 'updatedAt', 'receivedAt', 'soldAt', 'warrantyExpiry', 'joinedAt', 'renewsAt', 'lastLoginAt'];

function convert(name, rec, now) {
  const { id, ...rest } = rec;
  const doc = { _id: name === 'settings' ? rec.businessId : id, ...rest };
  DATE_FIELDS.forEach((f) => { if (typeof doc[f] === 'string') doc[f] = new Date(doc[f]); });
  doc.createdAt ||= now; doc.updatedAt ||= doc.createdAt;
  doc.__v = 0;
  return doc;
}

const names = Object.keys(MAP);
if (validateOnly) {
  const data = buildSeed(); let bad = 0;
  for (const name of names) {
    let n = 0;
    for (const r of data[name] || []) {
      const err = new MAP[name](convert(name, r, new Date())).validateSync();
      n += 1;
      if (err && bad++ < 15) console.log(`[validate] ${name} ${r.id}: ${Object.values(err.errors).map((e) => e.message).join('; ')}`);
    }
    console.log(`[validate] ${name.padEnd(18)} ${n} records`);
  }
  console.log(bad ? `[validate] ${bad} invalid record(s)` : '[validate] all demo records match the schemas');
  process.exit(bad ? 1 : 0);
}
await connectDB();
if (reset) {
  for (const n of names) await MAP[n].deleteMany({});
  await M.Counter.deleteMany({});
  console.log('[seed] existing data removed');
} else if (await M.Business.estimatedDocumentCount()) {
  console.log('[seed] database already contains data — nothing to do (use `npm run seed -- --reset` to start over)');
  await disconnectDB();
  process.exit(0);
}

const data = buildSeed();
const now = new Date();
const hashes = new Map();
for (const name of names) {
  const rows = (data[name] || []).map((r) => convert(name, r, now));
  if (name === 'users') {
    for (const u of rows) {
      if (!hashes.has(u.password)) hashes.set(u.password, await hashPassword(u.password));
      u.password = hashes.get(u.password);
      u.email = u.email.toLowerCase();
    }
  }
  if (rows.length) await MAP[name].collection.insertMany(rows, { ordered: true });
  console.log(`[seed] ${name.padEnd(18)} ${rows.length}`);
}

// purchase-order numbering continues after the seeded orders
const maxPo = {};
(data.purchases || []).forEach((p) => { const n = Number(String(p.poNumber).replace(/\D/g, '')) - 3000; maxPo[p.businessId] = Math.max(maxPo[p.businessId] || 0, n); });
for (const [biz, seq] of Object.entries(maxPo)) await M.Counter.updateOne({ _id: `po:${biz}` }, { $set: { seq: Math.max(seq, 0) } }, { upsert: true });

// invoice numbers continue after the seeded sales (never collide with existing invoices)
for (const b of data.businesses) {
  const nums = data.sales.filter((s) => s.businessId === b.id).map((s) => Number(String(s.invoiceNo).replace(/\D/g, '')));
  const st = data.settings.find((s) => s.businessId === b.id);
  if (nums.length && st) {
    const next = Math.max(...nums) + 1;
    if ((st.invoice?.nextNumber || 0) < next) await M.Settings.updateOne({ _id: b.id }, { $set: { 'invoice.nextNumber': next } });
  }
}

for (const n of names) {
  try { await MAP[n].createIndexes(); } catch (e) { console.warn(`[seed] index warning on ${n}: ${e.message}`); }
}
console.log('[seed] done. Log in with superadmin@retailpro.io / admin123 (other demo accounts: demo123)');
await disconnectDB();

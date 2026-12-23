import { Product, Batch, Serial, Movement } from '../models/index.js';
import { AppError, notFound } from '../utils/AppError.js';
import { round2, round3, genId } from '../utils/helpers.js';

/**
 * All stock mutations go through here. Quantity changes use a single atomic
 * `findOneAndUpdate` with a guard (`stock.<branch> >= qty`), so concurrent sales
 * can never drive stock negative, with or without transactions.
 */
export async function changeStock(uow, { businessId, productId, branchId, delta, allowNegative = false }) {
  const d = round3(delta);
  const key = `stock.${branchId}`;
  const filter = { _id: productId, businessId };
  if (d < 0 && !allowNegative) filter[key] = { $gte: -d - 1e-9 };
  const doc = await Product.findOneAndUpdate(filter, { $inc: { [key]: d } }, { new: true, ...uow.opts });
  if (!doc) {
    const exists = await Product.findOne({ _id: productId, businessId }, 'name stock', uow.opts);
    if (!exists) throw notFound('Product');
    const avail = Number(exists.stock?.[branchId] || 0);
    throw new AppError(`Insufficient stock for ${exists.name} (available ${avail})`, 422, { code: 'INSUFFICIENT_STOCK' });
  }
  uow.onRollback(() => Product.updateOne({ _id: productId, businessId }, { $inc: { [key]: -d } }));
  return doc;
}

export async function logMovement(uow, { businessId, productId, branchId, type, qty, reference = '', note = '', userName = 'System', balanceAfter = null }) {
  const [mv] = await Movement.create([{ businessId, productId, branchId, type, qty: round3(qty), reference, note, userName, balanceAfter }], uow.opts);
  uow.onRollback(() => Movement.deleteOne({ _id: mv._id }));
  return mv;
}

/** FEFO (earliest expiry first), falling back to FIFO for batches without an expiry date. */
export async function consumeBatches(uow, { businessId, productId, branchId, qty }) {
  const batches = await Batch.find({ businessId, productId, branchId, qty: { $gt: 0 } }, null, uow.opts);
  batches.sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999') || (a.receivedAt - b.receivedAt));
  let remaining = round3(qty);
  const allocations = [];
  for (const b of batches) {
    if (remaining <= 0) break;
    const take = round3(Math.min(b.qty, remaining));
    const res = await Batch.updateOne({ _id: b._id, qty: { $gte: take } }, { $inc: { qty: -take } }, uow.opts);
    if (!res.modifiedCount) continue; // lost a race on this batch; the next one is tried
    uow.onRollback(() => Batch.updateOne({ _id: b._id }, { $inc: { qty: take } }));
    remaining = round3(remaining - take);
    allocations.push({ batchId: b._id, batchNo: b.batchNo, expiryDate: b.expiryDate, qty: take });
  }
  return allocations; // any remainder came from legacy / untracked stock
}

export async function addBatch(uow, { businessId, productId, branchId, qty, batchNo, expiryDate = null, manufactureDate = null, costPrice = null }) {
  const no = batchNo || `B${Date.now().toString().slice(-6)}`;
  const existing = await Batch.findOneAndUpdate(
    { businessId, productId, branchId, batchNo: no },
    { $inc: { qty: round3(qty), initialQty: round3(qty) } },
    { new: true, ...uow.opts },
  );
  if (existing) {
    uow.onRollback(() => Batch.updateOne({ _id: existing._id }, { $inc: { qty: -round3(qty), initialQty: -round3(qty) } }));
    return existing;
  }
  const [rec] = await Batch.create([{ businessId, productId, branchId, batchNo: no, expiryDate, manufactureDate, receivedAt: new Date(), qty: round3(qty), initialQty: round3(qty), costPrice }], uow.opts);
  uow.onRollback(() => Batch.deleteOne({ _id: rec._id }));
  return rec;
}

export async function addSerials(uow, { businessId, productId, branchId, serials, warrantyMonths = 0, purchaseId = null }) {
  const out = [];
  const seen = new Set();
  for (const { serial, imei = '' } of serials) {
    const s = String(serial || '').trim();
    if (!s) throw new AppError('Serial number cannot be empty', 422);
    if (seen.has(s.toLowerCase())) throw new AppError(`Serial ${s} is entered twice`, 422, { code: 'DUPLICATE_SERIAL' });
    seen.add(s.toLowerCase());
    const dupe = await Serial.findOne({ businessId, serial: s }, '_id', { collation: { locale: 'en', strength: 2 }, ...uow.opts });
    if (dupe) throw new AppError(`Serial ${s} already exists`, 422, { code: 'DUPLICATE_SERIAL' });
    if (imei) {
      const d2 = await Serial.findOne({ businessId, imei }, '_id', uow.opts);
      if (d2) throw new AppError(`IMEI ${imei} already exists`, 422, { code: 'DUPLICATE_IMEI' });
    }
    const [rec] = await Serial.create([{ _id: genId('ser'), businessId, productId, branchId, serial: s, imei, status: 'in_stock', warrantyMonths, receivedAt: new Date(), purchaseId }], uow.opts);
    uow.onRollback(() => Serial.deleteOne({ _id: rec._id }));
    out.push(rec);
  }
  return out;
}

export { round2 };

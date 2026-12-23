import { Product, Batch, Serial, Branch } from '../models/index.js';
import { AppError, notFound, forbidden, unprocessable } from '../utils/AppError.js';
import { round3 } from '../utils/helpers.js';
import { runUnit } from '../utils/unitOfWork.js';
import { addBatch, addSerials, changeStock, consumeBatches, logMovement } from './stockService.js';

/** Branch-bound staff (cashier, managers) may only operate on their own branch; owners/accountants are unrestricted. */
export function assertBranchAccess(user, branchId) {
  if (user.branchId && user.role !== 'business_owner' && user.branchId !== branchId) {
    throw forbidden('You can only perform this action in your assigned branch');
  }
}

export async function assertBranch(businessId, branchId) {
  const b = await Branch.findOne({ _id: branchId, businessId });
  if (!b) throw unprocessable('Branch not found', { branchId: 'Unknown branch' });
  return b;
}

/**
 * Stock adjustment / stock in / stock out.
 * payload: { productId, branchId, direction:'in'|'out', qty, kind:'adjustment'|'stock', reason, note,
 *            batchNo?, expiryDate?, serials?:[{serial,imei}] (in), serialIds?:[] (out) }
 */
export async function adjustStock(user, payload) {
  const businessId = user.businessId;
  const { productId, branchId, direction, reason = '', note = '', kind = 'adjustment' } = payload;
  if (!['in', 'out'].includes(direction)) throw unprocessable('Direction must be "in" or "out"');
  await assertBranch(businessId, branchId);
  assertBranchAccess(user, branchId);
  const product = await Product.findOne({ _id: productId, businessId });
  if (!product) throw notFound('Product');

  return runUnit(async (uow) => {
    let qty = round3(Number(payload.qty));
    if (product.trackSerial) {
      if (direction === 'in') {
        const entries = (payload.serials || []).filter((s) => s.serial?.trim());
        if (!entries.length) throw unprocessable('Enter at least one serial number');
        await addSerials(uow, { businessId, productId, branchId, serials: entries, warrantyMonths: product.warrantyMonths });
        qty = entries.length;
      } else {
        const ids = payload.serialIds || [];
        if (!ids.length) throw unprocessable('Select the serial numbers to remove');
        const status = /damage|defect/i.test(reason) ? 'defective' : 'written_off';
        for (const id of ids) {
          const s = await Serial.findOneAndUpdate({ _id: id, businessId, productId, branchId, status: 'in_stock' }, { $set: { status } }, { new: false, ...uow.opts });
          if (!s) throw unprocessable('Selected serial is not in stock at this branch');
          uow.onRollback(() => Serial.updateOne({ _id: id }, { $set: { status: 'in_stock' } }));
        }
        qty = ids.length;
      }
    }
    if (!(qty > 0)) throw unprocessable('Quantity must be greater than zero', { qty: 'Must be greater than zero' });
    const after = await changeStock(uow, { businessId, productId, branchId, delta: direction === 'in' ? qty : -qty });
    if (product.trackBatch) {
      if (direction === 'in') await addBatch(uow, { businessId, productId, branchId, qty, batchNo: payload.batchNo, expiryDate: payload.expiryDate || null, costPrice: product.costPrice });
      else await consumeBatches(uow, { businessId, productId, branchId, qty });
    }
    const type = kind === 'stock' ? (direction === 'in' ? 'stock_in' : 'stock_out') : direction === 'in' ? 'adjustment_in' : 'adjustment_out';
    const reference = `${kind === 'stock' ? 'STK' : 'ADJ'}-${Date.now().toString().slice(-6)}`;
    await logMovement(uow, { businessId, productId, branchId, type, qty: direction === 'in' ? qty : -qty, reference, note: [reason, note].filter(Boolean).join(' — '), userName: user.name, balanceAfter: after.stock?.[branchId] ?? null });
    return { reference, qty };
  });
}

export async function writeOffBatch(user, batchId, reason = 'Expired') {
  const businessId = user.businessId;
  const batch = await Batch.findOne({ _id: batchId, businessId });
  if (!batch || batch.qty <= 0) throw unprocessable('Batch has no remaining quantity');
  assertBranchAccess(user, batch.branchId);
  return runUnit(async (uow) => {
    const qty = batch.qty;
    const res = await Batch.updateOne({ _id: batch._id, qty }, { $set: { qty: 0, writtenOff: true } }, uow.opts);
    if (!res.modifiedCount) throw new AppError('Batch was changed by someone else. Reload and try again.', 409, { code: 'CONFLICT' });
    uow.onRollback(() => Batch.updateOne({ _id: batch._id }, { $set: { qty, writtenOff: false } }));
    const after = await changeStock(uow, { businessId, productId: batch.productId, branchId: batch.branchId, delta: -qty, allowNegative: true });
    await logMovement(uow, { businessId, productId: batch.productId, branchId: batch.branchId, type: 'stock_out', qty: -qty, reference: batch.batchNo, note: `Batch write-off: ${reason}`, userName: user.name, balanceAfter: after.stock?.[batch.branchId] ?? null });
    return Batch.findById(batch._id, null, uow.opts);
  });
}

/** payload: { fromBranchId, toBranchId, note, items:[{ productId, qty, serialIds? }] } */
export async function transferStock(user, payload) {
  const businessId = user.businessId;
  const { fromBranchId, toBranchId, items, note = '' } = payload;
  if (fromBranchId === toBranchId) throw unprocessable('Source and destination branches must differ');
  if (!items?.length) throw unprocessable('Add at least one product');
  const [from, to] = await Promise.all([assertBranch(businessId, fromBranchId), assertBranch(businessId, toBranchId)]);
  assertBranchAccess(user, fromBranchId);
  const { Transfer } = await import('../models/index.js');
  const reference = `TRF-${Date.now().toString().slice(-7)}`;

  return runUnit(async (uow) => {
    const lines = [];
    for (const it of items) {
      const product = await Product.findOne({ _id: it.productId, businessId }, null, uow.opts);
      if (!product) throw notFound('Product');
      let qty = round3(Number(it.qty));
      if (product.trackSerial) {
        const ids = it.serialIds || [];
        if (!ids.length) throw unprocessable(`Select serial numbers for ${product.name}`);
        for (const id of ids) {
          const s = await Serial.findOneAndUpdate({ _id: id, businessId, productId: product._id, branchId: fromBranchId, status: 'in_stock' }, { $set: { branchId: toBranchId } }, { new: false, ...uow.opts });
          if (!s) throw unprocessable('Serial not available at source branch');
          uow.onRollback(() => Serial.updateOne({ _id: id }, { $set: { branchId: fromBranchId } }));
        }
        qty = ids.length;
      }
      if (!(qty > 0)) throw unprocessable(`Invalid quantity for ${product.name}`);
      const outDoc = await changeStock(uow, { businessId, productId: product._id, branchId: fromBranchId, delta: -qty });
      const inDoc = await changeStock(uow, { businessId, productId: product._id, branchId: toBranchId, delta: qty });
      if (product.trackBatch) {
        const allocations = await consumeBatches(uow, { businessId, productId: product._id, branchId: fromBranchId, qty });
        for (const a of allocations) await addBatch(uow, { businessId, productId: product._id, branchId: toBranchId, qty: a.qty, batchNo: a.batchNo, expiryDate: a.expiryDate, costPrice: product.costPrice });
      }
      await logMovement(uow, { businessId, productId: product._id, branchId: fromBranchId, type: 'transfer_out', qty: -qty, reference, note: `To ${to.name}`, userName: user.name, balanceAfter: outDoc.stock?.[fromBranchId] ?? null });
      await logMovement(uow, { businessId, productId: product._id, branchId: toBranchId, type: 'transfer_in', qty, reference, note: `From ${from.name}`, userName: user.name, balanceAfter: inDoc.stock?.[toBranchId] ?? null });
      lines.push({ productId: product._id, name: product.name, qty, serialIds: it.serialIds || [] });
    }
    const [rec] = await Transfer.create([{ businessId, reference, fromBranchId, toBranchId, items: lines, status: 'completed', note, createdBy: user.name }], uow.opts);
    uow.onRollback(() => Transfer.deleteOne({ _id: rec._id }));
    return rec;
  });
}

/** Change a serial's status / notes. Moving in/out of stock keeps product stock and the ledger in sync. */
export async function updateSerial(user, id, { status, notes }) {
  const businessId = user.businessId;
  const s = await Serial.findOne({ _id: id, businessId });
  if (!s) throw notFound('Serial');
  const allowed = ['in_stock', 'defective', 'written_off', 'returned'];
  if (status && status !== s.status) {
    if (s.status === 'sold') throw unprocessable('Sold serials change status through returns only');
    if (!allowed.includes(status)) throw unprocessable(`Status must be one of: ${allowed.join(', ')}`);
  }
  return runUnit(async (uow) => {
    const patch = {};
    if (notes !== undefined) patch.notes = String(notes).slice(0, 500);
    if (status && status !== s.status) {
      patch.status = status;
      const was = s.status === 'in_stock';
      const will = status === 'in_stock';
      if (was !== will) {
        assertBranchAccess(user, s.branchId);
        const after = await changeStock(uow, { businessId, productId: s.productId, branchId: s.branchId, delta: will ? 1 : -1, allowNegative: true });
        await logMovement(uow, { businessId, productId: s.productId, branchId: s.branchId, type: will ? 'adjustment_in' : 'adjustment_out', qty: will ? 1 : -1, reference: s.serial, note: `Serial status: ${s.status} → ${status}`, userName: user.name, balanceAfter: after.stock?.[s.branchId] ?? null });
      }
    }
    const prev = { status: s.status, notes: s.notes };
    await Serial.updateOne({ _id: s._id }, { $set: patch }, uow.opts);
    uow.onRollback(() => Serial.updateOne({ _id: s._id }, { $set: prev }));
    return Serial.findById(s._id, null, uow.opts);
  });
}

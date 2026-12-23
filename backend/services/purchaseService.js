import { Product, Supplier, Purchase, Counter } from '../models/index.js';
import { notFound, unprocessable } from '../utils/AppError.js';
import { round2, round3 } from '../utils/helpers.js';
import { runUnit, casUpdate } from '../utils/unitOfWork.js';
import { addBatch, addSerials, changeStock, logMovement } from './stockService.js';
import { assertBranch, assertBranchAccess } from './inventoryService.js';

const payStatus = (paid, total) => (paid >= total - 0.001 ? 'paid' : paid > 0 ? 'partial' : 'unpaid');
const totalsOf = (items, shipping = 0, taxRate = 0) => {
  const subtotal = round2(items.reduce((a, i) => a + i.qty * i.cost, 0));
  const tax = round2(subtotal * (Number(taxRate) / 100));
  return { subtotal, tax, shipping: round2(shipping), total: round2(subtotal + tax + Number(shipping || 0)) };
};

async function buildItems(businessId, raw = []) {
  if (!raw.length) throw unprocessable('Add at least one product');
  const products = await Product.find({ _id: { $in: raw.map((i) => i.productId) }, businessId });
  const map = Object.fromEntries(products.map((p) => [p._id, p]));
  return raw.map((i) => {
    const p = map[i.productId];
    if (!p) throw unprocessable('A product in this order no longer exists');
    if (!(Number(i.qty) > 0)) throw unprocessable(`Invalid quantity for ${p.name}`);
    if (!(Number(i.cost) >= 0)) throw unprocessable(`Invalid cost for ${p.name}`);
    return { productId: p._id, name: p.name, sku: p.sku, unit: p.unit, qty: round3(i.qty), cost: round2(i.cost), receivedQty: 0 };
  });
}

export async function createPurchase(user, payload) {
  const businessId = user.businessId;
  await assertBranch(businessId, payload.branchId);
  const supplier = await Supplier.findOne({ _id: payload.supplierId, businessId });
  if (!supplier) throw unprocessable('Supplier not found', { supplierId: 'Unknown supplier' });
  const items = await buildItems(businessId, payload.items);
  const totals = totalsOf(items, payload.shipping, payload.taxRate);
  const status = ['draft', 'ordered'].includes(payload.status) ? payload.status : 'ordered';
  const paidAmount = status === 'draft' ? 0 : round2(Math.min(Math.max(Number(payload.paidAmount || 0), 0), totals.total));
  return runUnit(async (uow) => {
    const c = await Counter.findOneAndUpdate({ _id: `po:${businessId}` }, { $inc: { seq: 1 } }, { new: true, upsert: true, ...uow.opts });
    const rec = (await Purchase.create([{
      businessId, branchId: payload.branchId, poNumber: `PO-${3000 + c.seq}`, supplierId: supplier._id, supplierName: supplier.name,
      items, ...totals, taxRate: Number(payload.taxRate || 0), paidAmount, paymentStatus: payStatus(paidAmount, totals.total),
      status, expectedDate: payload.expectedDate || null, note: String(payload.note || '').slice(0, 500), createdBy: user.name,
      payments: paidAmount ? [{ amount: paidAmount, method: 'bank', paidAt: new Date().toISOString() }] : [],
    }], uow.opts))[0];
    uow.onRollback(() => Purchase.deleteOne({ _id: rec._id }));
    if (status !== 'draft') {
      const owed = round2(totals.total - paidAmount);
      await Supplier.updateOne({ _id: supplier._id }, { $inc: { balance: owed } }, uow.opts);
      uow.onRollback(() => Supplier.updateOne({ _id: supplier._id }, { $inc: { balance: -owed } }));
    }
    return rec;
  });
}

export async function updatePurchase(user, id, payload) {
  const businessId = user.businessId;
  const po = await Purchase.findOne({ _id: id, businessId });
  if (!po) throw notFound('Purchase');
  if (po.status !== 'draft') throw unprocessable('Only draft purchases can be edited');
  await assertBranch(businessId, payload.branchId);
  const supplier = await Supplier.findOne({ _id: payload.supplierId, businessId });
  if (!supplier) throw unprocessable('Supplier not found', { supplierId: 'Unknown supplier' });
  const items = await buildItems(businessId, payload.items);
  const totals = totalsOf(items, payload.shipping, payload.taxRate);
  const status = ['draft', 'ordered'].includes(payload.status) ? payload.status : 'draft';
  return runUnit(async (uow) => {
    await casUpdate(Purchase, po, {
      supplierId: supplier._id, supplierName: supplier.name, branchId: payload.branchId, items, ...totals, taxRate: Number(payload.taxRate || 0),
      expectedDate: payload.expectedDate || null, note: String(payload.note || '').slice(0, 500), status, paymentStatus: payStatus(po.paidAmount, totals.total),
    }, uow, 'Purchase');
    if (status !== 'draft') {
      const owed = round2(totals.total - po.paidAmount);
      await Supplier.updateOne({ _id: supplier._id }, { $inc: { balance: owed } }, uow.opts);
      uow.onRollback(() => Supplier.updateOne({ _id: supplier._id }, { $inc: { balance: -owed } }));
    }
    return Purchase.findById(po._id, null, uow.opts);
  });
}

/** payload: { items:[{ productId, qty, batchNo?, expiryDate?, serials?:[{serial,imei}] }] } */
export async function receivePurchase(user, id, payload) {
  const businessId = user.businessId;
  const po = await Purchase.findOne({ _id: id, businessId });
  if (!po) throw notFound('Purchase');
  assertBranchAccess(user, po.branchId);
  if (['received', 'cancelled', 'draft'].includes(po.status)) throw unprocessable(`Cannot receive a ${po.status} purchase`);

  return runUnit(async (uow) => {
    const lines = JSON.parse(JSON.stringify(po.items));
    let any = false;
    for (const ri of payload.items || []) {
      const line = lines.find((l) => l.productId === ri.productId);
      if (!line) continue;
      const product = await Product.findOne({ _id: ri.productId, businessId }, null, uow.opts);
      if (!product) throw unprocessable(`Product ${line.name} no longer exists`);
      const remaining = round3(line.qty - (line.receivedQty || 0));
      let qty = round3(Number(ri.qty || 0));
      let entries = [];
      if (product.trackSerial) {
        entries = (ri.serials || []).filter((s) => s.serial?.trim());
        qty = entries.length;
      }
      if (qty <= 0) continue;
      if (qty > remaining + 0.001) throw unprocessable(`Cannot receive more than ordered for ${line.name} (remaining ${remaining})`);
      if (entries.length) await addSerials(uow, { businessId, productId: product._id, branchId: po.branchId, serials: entries, warrantyMonths: product.warrantyMonths, purchaseId: po._id });
      any = true;
      const after = await changeStock(uow, { businessId, productId: product._id, branchId: po.branchId, delta: qty });
      if (product.trackBatch) await addBatch(uow, { businessId, productId: product._id, branchId: po.branchId, qty, batchNo: ri.batchNo, expiryDate: ri.expiryDate || null, costPrice: line.cost });
      line.receivedQty = round3((line.receivedQty || 0) + qty);
      const prevCost = product.costPrice;
      await Product.updateOne({ _id: product._id }, { $set: { costPrice: line.cost } }, uow.opts);
      uow.onRollback(() => Product.updateOne({ _id: product._id }, { $set: { costPrice: prevCost } }));
      await logMovement(uow, { businessId, productId: product._id, branchId: po.branchId, type: 'purchase', qty, reference: po.poNumber, note: po.supplierName, userName: user.name, balanceAfter: after.stock?.[po.branchId] ?? null });
    }
    if (!any) throw unprocessable('Enter a quantity to receive');
    const complete = lines.every((l) => (l.receivedQty || 0) >= l.qty - 0.001);
    await casUpdate(Purchase, po, { items: lines, status: complete ? 'received' : 'partial', receivedAt: complete ? new Date() : po.receivedAt }, uow, 'Purchase');
    return Purchase.findById(po._id, null, uow.opts);
  });
}

export async function setPurchaseStatus(user, id, status) {
  const businessId = user.businessId;
  if (!['ordered', 'cancelled'].includes(status)) throw unprocessable('Status must be "ordered" or "cancelled"');
  const po = await Purchase.findOne({ _id: id, businessId });
  if (!po) throw notFound('Purchase');
  return runUnit(async (uow) => {
    let delta = 0;
    if (status === 'cancelled') {
      if (po.status === 'cancelled') throw unprocessable('Purchase is already cancelled');
      if (po.items.some((i) => i.receivedQty > 0)) throw unprocessable('Cannot cancel a purchase that has received stock');
      if (po.status !== 'draft') delta = -round2(po.total - po.paidAmount);
    } else {
      if (po.status !== 'draft') throw unprocessable('Only draft purchases can be marked as ordered');
      delta = round2(po.total - po.paidAmount);
    }
    await casUpdate(Purchase, po, { status }, uow, 'Purchase');
    if (delta) {
      await Supplier.updateOne({ _id: po.supplierId, businessId }, { $inc: { balance: delta } }, uow.opts);
      uow.onRollback(() => Supplier.updateOne({ _id: po.supplierId }, { $inc: { balance: -delta } }));
    }
    return Purchase.findById(po._id, null, uow.opts);
  });
}

export async function recordPurchasePayment(user, id, { amount, method = 'bank' }) {
  const po = await Purchase.findOne({ _id: id, businessId: user.businessId });
  if (!po) throw notFound('Purchase');
  if (['draft', 'cancelled'].includes(po.status)) throw unprocessable(`Cannot pay a ${po.status} purchase`);
  if (!['cash', 'card', 'bank'].includes(method)) throw unprocessable('Invalid payment method');
  const amt = round2(amount);
  const due = round2(po.total - po.paidAmount);
  if (!(amt > 0) || amt > due + 0.001) throw unprocessable(`Payment must be between 0 and ${due}`);
  return runUnit(async (uow) => {
    const paid = round2(po.paidAmount + amt);
    await casUpdate(Purchase, po, { paidAmount: paid, paymentStatus: payStatus(paid, po.total), payments: [...po.payments, { amount: amt, method, paidAt: new Date().toISOString() }] }, uow, 'Purchase');
    await Supplier.updateOne({ _id: po.supplierId, businessId: user.businessId }, { $inc: { balance: -amt } }, uow.opts);
    uow.onRollback(() => Supplier.updateOne({ _id: po.supplierId }, { $inc: { balance: amt } }));
    return Purchase.findById(po._id, null, uow.opts);
  });
}

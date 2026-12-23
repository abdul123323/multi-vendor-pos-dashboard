import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realPurchaseService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId, getUserName } from './session';
import { addBatch, addSerials, changeStock, logMovement } from './mock/stockEngine';
import { round2, uid } from '@/utils/helpers';

const scoped = (r) => r.businessId === getBusinessId();

const computeTotals = (items, shipping = 0, taxRate = 0) => {
  const subtotal = round2(items.reduce((a, i) => a + Number(i.qty) * Number(i.cost), 0));
  const tax = round2(subtotal * (Number(taxRate) / 100));
  return { subtotal, tax, shipping: round2(shipping), total: round2(subtotal + tax + Number(shipping || 0)) };
};

const paymentStatus = (paid, total) => (paid >= total - 0.001 ? 'paid' : paid > 0 ? 'partial' : 'unpaid');

const mock = {
  async list() {
    await delay();
    return db.where('purchases', scoped).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async get(id) {
    await delay();
    const p = db.findOrFail('purchases', id, 'Purchase');
    if (!scoped(p)) throw new AppError('Purchase not found', { status: 404 });
    return p;
  },

  /** payload: { supplierId, branchId, items: [{ productId, qty, cost }], taxRate, shipping, expectedDate, note, status, paidAmount } */
  async create(payload) {
    await delay(500);
    const businessId = getBusinessId();
    if (!payload.items?.length) throw new AppError('Add at least one product', { status: 422 });
    const supplier = db.findOrFail('suppliers', payload.supplierId, 'Supplier');
    const products = db.where('products', scoped);
    const items = payload.items.map((i) => {
      const p = products.find((x) => x.id === i.productId);
      return { productId: i.productId, name: p?.name, sku: p?.sku, unit: p?.unit, qty: round2(i.qty), cost: round2(i.cost), receivedQty: 0 };
    });
    const totals = computeTotals(items, payload.shipping, payload.taxRate);
    const paidAmount = round2(Math.min(Number(payload.paidAmount || 0), totals.total));
    const count = db.where('purchases', scoped).length;
    return db.transaction(['purchases', 'suppliers'], (draft) => {
      const rec = {
        id: uid('pur'), businessId, branchId: payload.branchId, poNumber: `PO-${String(3001 + count)}`,
        supplierId: supplier.id, supplierName: supplier.name, items, ...totals, taxRate: Number(payload.taxRate || 0),
        paidAmount, paymentStatus: paymentStatus(paidAmount, totals.total),
        status: payload.status || 'ordered', expectedDate: payload.expectedDate || null, note: payload.note || '',
        createdBy: getUserName(), createdAt: new Date().toISOString(), receivedAt: null, payments: paidAmount ? [{ amount: paidAmount, method: 'bank', paidAt: new Date().toISOString() }] : [],
      };
      draft.purchases.unshift(rec);
      if (rec.status !== 'draft') {
        const s = draft.suppliers.find((x) => x.id === supplier.id);
        s.balance = round2((s.balance || 0) + totals.total - paidAmount);
      }
      return rec;
    });
  },

  async update(id, payload) {
    await delay(400);
    const current = db.findOrFail('purchases', id, 'Purchase');
    if (current.status !== 'draft') throw new AppError('Only draft purchases can be edited', { status: 422 });
    const products = db.where('products', scoped);
    const items = payload.items.map((i) => {
      const p = products.find((x) => x.id === i.productId);
      return { productId: i.productId, name: p?.name, sku: p?.sku, unit: p?.unit, qty: round2(i.qty), cost: round2(i.cost), receivedQty: 0 };
    });
    const supplier = db.findOrFail('suppliers', payload.supplierId, 'Supplier');
    const totals = computeTotals(items, payload.shipping, payload.taxRate);
    return db.transaction(['purchases', 'suppliers'], (draft) => {
      const rec = draft.purchases.find((p) => p.id === id);
      Object.assign(rec, { supplierId: supplier.id, supplierName: supplier.name, branchId: payload.branchId, items, ...totals, taxRate: Number(payload.taxRate || 0), expectedDate: payload.expectedDate, note: payload.note, status: payload.status || 'draft', paymentStatus: paymentStatus(rec.paidAmount, totals.total) });
      if (rec.status !== 'draft') {
        const s = draft.suppliers.find((x) => x.id === supplier.id);
        s.balance = round2((s.balance || 0) + totals.total - rec.paidAmount);
      }
      return rec;
    });
  },

  /**
   * Receive stock against a purchase order.
   * payload: { items: [{ productId, qty, batchNo?, expiryDate?, serials?: [{serial, imei}] }] }
   */
  async receive(id, payload) {
    await delay(600);
    const businessId = getBusinessId();
    return db.transaction(['purchases', 'products', 'batches', 'serials', 'movements'], (draft) => {
      const po = draft.purchases.find((p) => p.id === id && p.businessId === businessId);
      if (!po) throw new AppError('Purchase not found', { status: 404 });
      if (['received', 'cancelled', 'draft'].includes(po.status)) throw new AppError(`Cannot receive a ${po.status} purchase`, { status: 422 });
      let receivedSomething = false;
      payload.items.forEach((ri) => {
        const line = po.items.find((l) => l.productId === ri.productId);
        if (!line) return;
        const product = draft.products.find((p) => p.id === ri.productId);
        if (!product) throw new AppError(`Product ${line.name} no longer exists`, { status: 422 });
        const remaining = round2(line.qty - (line.receivedQty || 0));
        let qty = round2(Number(ri.qty || 0));
        if (product.trackSerial) {
          const entries = (ri.serials || []).filter((s) => s.serial?.trim());
          qty = entries.length;
          if (qty) addSerials(draft, { businessId, productId: product.id, branchId: po.branchId, serials: entries, warrantyMonths: product.warrantyMonths, purchaseId: po.id });
        }
        if (qty <= 0) return;
        if (qty > remaining + 0.001) throw new AppError(`Cannot receive more than ordered for ${line.name} (remaining ${remaining})`, { status: 422 });
        receivedSomething = true;
        changeStock(draft, product.id, po.branchId, qty);
        if (product.trackBatch) addBatch(draft, { businessId, productId: product.id, branchId: po.branchId, qty, batchNo: ri.batchNo, expiryDate: ri.expiryDate, costPrice: line.cost });
        line.receivedQty = round2((line.receivedQty || 0) + qty);
        // keep product cost price in sync with the latest purchase cost
        product.costPrice = line.cost;
        logMovement(draft, { businessId, productId: product.id, branchId: po.branchId, type: 'purchase', qty, reference: po.poNumber, note: po.supplierName, userName: getUserName() });
      });
      if (!receivedSomething) throw new AppError('Enter a quantity to receive', { status: 422 });
      const complete = po.items.every((l) => (l.receivedQty || 0) >= l.qty - 0.001);
      po.status = complete ? 'received' : 'partial';
      if (complete) po.receivedAt = new Date().toISOString();
      return po;
    });
  },

  async setStatus(id, status) {
    await delay(300);
    return db.transaction(['purchases', 'suppliers'], (draft) => {
      const po = draft.purchases.find((p) => p.id === id);
      if (!po) throw new AppError('Purchase not found', { status: 404 });
      if (status === 'cancelled') {
        if (po.items.some((i) => i.receivedQty > 0)) throw new AppError('Cannot cancel a purchase that has received stock', { status: 422 });
        if (po.status !== 'draft') {
          const s = draft.suppliers.find((x) => x.id === po.supplierId);
          if (s) s.balance = round2((s.balance || 0) - (po.total - po.paidAmount));
        }
      }
      if (status === 'ordered' && po.status === 'draft') {
        const s = draft.suppliers.find((x) => x.id === po.supplierId);
        if (s) s.balance = round2((s.balance || 0) + po.total - po.paidAmount);
      }
      po.status = status;
      return po;
    });
  },

  async recordPayment(id, { amount, method = 'bank' }) {
    await delay(300);
    return db.transaction(['purchases', 'suppliers'], (draft) => {
      const po = draft.purchases.find((p) => p.id === id);
      const amt = round2(amount);
      const due = round2(po.total - po.paidAmount);
      if (!(amt > 0) || amt > due + 0.001) throw new AppError(`Payment must be between 0 and ${due}`, { status: 422 });
      po.paidAmount = round2(po.paidAmount + amt);
      po.paymentStatus = paymentStatus(po.paidAmount, po.total);
      po.payments = [...(po.payments || []), { amount: amt, method, paidAt: new Date().toISOString() }];
      const s = draft.suppliers.find((x) => x.id === po.supplierId);
      if (s) s.balance = round2((s.balance || 0) - amt);
      return po;
    });
  },

  async remove(id) {
    await delay(300);
    const po = db.findOrFail('purchases', id, 'Purchase');
    if (!['draft', 'cancelled'].includes(po.status)) throw new AppError('Only draft or cancelled purchases can be deleted', { status: 422 });
    db.remove('purchases', id);
    return { id };
  },
};

export const purchaseService = API_CONFIG.useMock ? mock : realPurchaseService;

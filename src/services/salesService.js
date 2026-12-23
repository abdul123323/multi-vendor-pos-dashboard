import { addMonths } from 'date-fns';
import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realSalesService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId, getSession, getUserName } from './session';
import { changeStock, consumeBatches, addBatch, logMovement } from './mock/stockEngine';
import { calculateCart } from '@/utils/pos';
import { round2, uid } from '@/utils/helpers';

const scoped = (r) => r.businessId === getBusinessId();
const nowIso = () => new Date().toISOString();

const mock = {
  async list() {
    await delay();
    return db.where('sales', scoped).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  async get(id) {
    await delay();
    const sale = db.findOrFail('sales', id, 'Sale');
    if (!scoped(sale)) throw new AppError('Sale not found', { status: 404 });
    return { ...sale, returns: db.where('returns', (r) => r.saleId === id) };
  },

  /**
   * Complete a checkout.
   * payload: { branchId, customerId, items: [{ productId, qty, price, taxRate, serials: [{id}], variation, name, sku, unit }],
   *            discount: { type, value }, payments: [{ method, amount }], note }
   */
  async create(payload) {
    await delay(600);
    const businessId = getBusinessId();
    const { user } = getSession();
    const settings = db.find('settings', businessId);
    const business = db.find('businesses', businessId);
    const { branchId, customerId, items, discount, payments = [], note = '' } = payload;
    if (!branchId) throw new AppError('Select a branch before checkout', { status: 422 });
    if (!items?.length) throw new AppError('Cart is empty', { status: 422 });

    const totals = calculateCart(items, discount, { pricesIncludeTax: settings?.tax?.pricesIncludeTax });
    const amountPaid = round2(payments.reduce((a, p) => a + Number(p.amount || 0), 0));
    const customer = customerId ? db.find('customers', customerId) : null;
    const due = round2(Math.max(0, totals.total - amountPaid));
    if (due > 0 && !customer) throw new AppError('Payment is less than the total. Select a customer to record the balance on account.', { status: 422, code: 'UNDERPAID' });
    const nonCash = payments.filter((p) => p.method !== 'cash').reduce((a, p) => a + Number(p.amount || 0), 0);
    if (nonCash > totals.total + 0.001) throw new AppError('Card / bank amounts cannot exceed the total', { status: 422 });
    const change = round2(Math.max(0, amountPaid - totals.total));

    return db.transaction(['products', 'batches', 'serials', 'movements', 'sales', 'settings', 'customers'], (draft) => {
      const s = draft.settings.find((x) => x.id === businessId);
      const number = s?.invoice?.nextNumber || 1001;
      const invoiceNo = `${s?.invoice?.prefix || 'INV-'}${number}`;
      if (s) s.invoice.nextNumber = number + 1;
      const saleId = uid('sal');
      const createdAt = nowIso();

      // Validate total quantity per product against branch stock
      const perProduct = {};
      items.forEach((i) => (perProduct[i.productId] = round2((perProduct[i.productId] || 0) + Number(i.qty))));
      Object.entries(perProduct).forEach(([pid, q]) => {
        const p = draft.products.find((x) => x.id === pid);
        if (!p) throw new AppError('A product in the cart no longer exists', { status: 422 });
        const avail = Number(p.stock?.[branchId] || 0);
        if (q > avail && !s?.store?.allowNegativeStock) throw new AppError(`Insufficient stock for ${p.name}: ${avail} available, ${q} requested`, { status: 422, code: 'INSUFFICIENT_STOCK' });
      });

      let needsDelivery = false;
      let needsInstall = false;
      const lines = items.map((i) => {
        const p = draft.products.find((x) => x.id === i.productId);
        if (p.requiresDelivery) needsDelivery = true;
        if (p.requiresInstallation) needsInstall = true;
        const line = {
          productId: p.id, name: i.name || p.name, sku: i.sku || p.sku, unit: p.unit, qty: round2(i.qty), price: round2(i.price),
          costPrice: p.costPrice, taxRate: Number(i.taxRate) || 0, discount: 0, variation: i.variation || '',
          serials: [], batchAllocations: [], returnedQty: 0,
        };
        if (p.trackSerial) {
          const ids = (i.serials || []).map((x) => x.id);
          if (ids.length !== Number(i.qty)) throw new AppError(`Select ${i.qty} serial number(s) for ${p.name}`, { status: 422 });
          ids.forEach((sid) => {
            const ser = draft.serials.find((x) => x.id === sid);
            if (!ser || ser.status !== 'in_stock' || ser.branchId !== branchId) throw new AppError(`Serial ${ser?.serial || sid} is not available`, { status: 422 });
            ser.status = 'sold';
            ser.saleId = saleId;
            ser.soldAt = createdAt;
            ser.customerId = customerId || null;
            ser.warrantyExpiry = ser.warrantyMonths ? addMonths(new Date(), ser.warrantyMonths).toISOString() : null;
            line.serials.push({ id: ser.id, serial: ser.serial, imei: ser.imei });
          });
        }
        changeStock(draft, p.id, branchId, -line.qty, { allowNegative: !!s?.store?.allowNegativeStock });
        if (p.trackBatch) line.batchAllocations = consumeBatches(draft, p.id, branchId, line.qty);
        logMovement(draft, { businessId, productId: p.id, branchId, type: 'sale', qty: -line.qty, reference: invoiceNo, userName: user?.name });
        return line;
      });

      if (customer) {
        const c = draft.customers.find((x) => x.id === customer.id);
        c.totalSpent = round2((c.totalSpent || 0) + totals.total);
        if (due > 0) c.balance = round2((c.balance || 0) + due);
      }

      const sale = {
        id: saleId, businessId, branchId, invoiceNo,
        customerId: customer?.id || null, customerName: customer?.name || 'Walk-in Customer',
        cashierId: user?.id, cashierName: user?.name,
        items: lines,
        subtotal: totals.subtotal, discountTotal: totals.discountTotal, discountType: discount?.type || 'percent', discountValue: Number(discount?.value) || 0,
        taxTotal: totals.taxTotal, taxBreakdown: totals.taxBreakdown, total: totals.total,
        payments: payments.filter((p) => Number(p.amount) > 0).map((p) => ({ method: p.method, amount: round2(p.amount), reference: p.reference || '' })),
        paymentMethod: payments.filter((p) => Number(p.amount) > 0).length > 1 ? 'split' : payments[0]?.method || 'credit',
        amountPaid, change, amountDue: due,
        paymentStatus: due > 0 ? (amountPaid > 0 ? 'partial' : 'unpaid') : 'paid',
        status: 'completed', note, createdAt, currency: business?.currency,
        delivery: needsDelivery ? { status: 'pending', address: customer?.address || '', scheduledAt: null } : null,
        installation: needsInstall ? { status: 'pending', technician: '', scheduledAt: null, notes: '' } : null,
      };
      draft.sales.unshift(sale);
      return sale;
    });
  },

  /**
   * Process a return / refund.
   * payload: { items: [{ productId, qty, serialIds? }], refundMethod, reason, restock }
   */
  async processReturn(saleId, payload) {
    await delay(500);
    const businessId = getBusinessId();
    const { items, refundMethod = 'cash', reason = '', restock = true } = payload;
    if (!items?.some((i) => Number(i.qty) > 0)) throw new AppError('Select at least one item to return', { status: 422 });
    return db.transaction(['products', 'batches', 'serials', 'movements', 'sales', 'returns', 'customers'], (draft) => {
      const sale = draft.sales.find((x) => x.id === saleId && x.businessId === businessId);
      if (!sale) throw new AppError('Sale not found', { status: 404 });
      const ratio = sale.subtotal ? (sale.subtotal - sale.discountTotal) / sale.subtotal : 1;
      const returnNo = `RET-${Date.now().toString().slice(-6)}`;
      const lines = [];
      items.filter((i) => Number(i.qty) > 0).forEach((ri) => {
        const line = sale.items.find((l) => l.productId === ri.productId && (ri.variation === undefined || l.variation === ri.variation));
        if (!line) throw new AppError('Item not part of this sale', { status: 422 });
        const maxQty = round2(line.qty - (line.returnedQty || 0));
        const qty = line.serials?.length ? (ri.serialIds || []).length : round2(ri.qty);
        if (qty <= 0 || qty > maxQty) throw new AppError(`Invalid return quantity for ${line.name} (max ${maxQty})`, { status: 422 });
        line.returnedQty = round2((line.returnedQty || 0) + qty);
        const base = line.price * qty * ratio;
        const amount = round2(base + base * (line.taxRate / 100));
        const serialObjs = [];
        (ri.serialIds || []).forEach((sid) => {
          const ser = draft.serials.find((x) => x.id === sid);
          if (ser) {
            ser.status = restock ? 'in_stock' : 'defective';
            ser.saleId = restock ? null : ser.saleId;
            ser.branchId = sale.branchId;
            serialObjs.push({ id: ser.id, serial: ser.serial });
          }
        });
        if (restock) {
          changeStock(draft, line.productId, sale.branchId, qty);
          const product = draft.products.find((p) => p.id === line.productId);
          if (product?.trackBatch) {
            const alloc = line.batchAllocations?.[0];
            addBatch(draft, { businessId, productId: line.productId, branchId: sale.branchId, qty, batchNo: alloc?.batchNo || 'RETURNS', expiryDate: alloc?.expiryDate, costPrice: line.costPrice });
          }
          logMovement(draft, { businessId, productId: line.productId, branchId: sale.branchId, type: 'return', qty, reference: returnNo, note: reason || `Return on ${sale.invoiceNo}`, userName: getUserName() });
        }
        lines.push({ productId: line.productId, name: line.name, qty, amount, serials: serialObjs });
      });
      const refundAmount = round2(lines.reduce((a, l) => a + l.amount, 0));
      const fullyReturned = sale.items.every((l) => round2(l.returnedQty || 0) >= l.qty);
      sale.status = fullyReturned ? 'returned' : 'partially_returned';
      sale.paymentStatus = fullyReturned ? 'refunded' : 'partially_refunded';
      sale.refundedTotal = round2((sale.refundedTotal || 0) + refundAmount);
      if (refundMethod === 'credit' && sale.customerId) {
        const c = draft.customers.find((x) => x.id === sale.customerId);
        if (c) c.balance = round2((c.balance || 0) - refundAmount);
      }
      const rec = {
        id: uid('ret'), businessId, branchId: sale.branchId, saleId, invoiceNo: sale.invoiceNo, returnNo,
        customerName: sale.customerName, items: lines, refundAmount, refundMethod, reason, restock,
        processedBy: getUserName(), createdAt: nowIso(),
      };
      draft.returns.unshift(rec);
      return rec;
    });
  },

  async listReturns() {
    await delay();
    return db.where('returns', scoped).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /** Update appliance delivery / installation records */
  async updateFulfillment(saleId, { delivery, installation }) {
    await delay(300);
    return db.update('sales', saleId, (s) => ({
      ...s,
      delivery: delivery ? { ...(s.delivery || {}), ...delivery } : s.delivery,
      installation: installation ? { ...(s.installation || {}), ...installation } : s.installation,
    }));
  },

  /** Record a payment against an unpaid / partially paid sale */
  async recordPayment(saleId, { amount, method }) {
    await delay(300);
    return db.transaction(['sales', 'customers'], (draft) => {
      const sale = draft.sales.find((s) => s.id === saleId);
      const amt = round2(amount);
      if (!sale || !(amt > 0) || amt > (sale.amountDue || 0) + 0.001) throw new AppError('Invalid payment amount', { status: 422 });
      sale.payments.push({ method, amount: amt, reference: 'Balance payment', paidAt: nowIso() });
      sale.amountPaid = round2(sale.amountPaid + amt);
      sale.amountDue = round2(sale.amountDue - amt);
      sale.paymentStatus = sale.amountDue <= 0 ? 'paid' : 'partial';
      const c = draft.customers.find((x) => x.id === sale.customerId);
      if (c) c.balance = round2((c.balance || 0) - amt);
      return sale;
    });
  },
};

export const salesService = API_CONFIG.useMock ? mock : realSalesService;

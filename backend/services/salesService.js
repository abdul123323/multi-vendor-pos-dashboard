import { addMonths } from 'date-fns';
import { Product, Serial, Sale, Return, Customer, Settings, Business } from '../models/index.js';
import { AppError, notFound, unprocessable } from '../utils/AppError.js';
import { round2, round3, isWeightUnit } from '../utils/helpers.js';
import { calculateCart } from '../utils/pos.js';
import { runUnit, casUpdate } from '../utils/unitOfWork.js';
import { addBatch, changeStock, consumeBatches, logMovement } from './stockService.js';
import { assertBranch, assertBranchAccess } from './inventoryService.js';

const PAYMENT_METHODS = ['cash', 'card', 'bank', 'wallet', 'credit'];

/**
 * Complete a checkout. Prices, tax and totals are recomputed on the server from the
 * product catalogue — the client only says *what* and *how many*.
 * payload: { branchId, customerId?, items:[{productId, qty, variation?, serials?:[{id}] }],
 *            discount:{type,value}, payments:[{method,amount,reference?}], note }
 */
export async function createSale(user, payload) {
  const businessId = user.businessId;
  const { branchId, customerId = null, items = [], discount = { type: 'percent', value: 0 }, payments = [], note = '' } = payload;
  if (!branchId) throw unprocessable('Select a branch before checkout', { branchId: 'Required' });
  if (!items.length) throw unprocessable('Cart is empty');
  await assertBranch(businessId, branchId);
  // cashiers are bound to their branch; owners / managers may sell anywhere
  if (user.role === 'cashier') assertBranchAccess(user, branchId);

  const [settings, business, customer] = await Promise.all([
    Settings.findById(businessId).lean(),
    Business.findById(businessId).lean(),
    customerId ? Customer.findOne({ _id: customerId, businessId }) : null,
  ]);
  if (customerId && !customer) throw unprocessable('Customer not found', { customerId: 'Unknown customer' });
  if (settings?.store?.requireCustomer && !customer) throw unprocessable('A customer is required for every sale', { customerId: 'Required' });
  const allowNegative = !!settings?.store?.allowNegativeStock;

  // Load products once; build trusted lines
  const ids = [...new Set(items.map((i) => i.productId))];
  const products = await Product.find({ _id: { $in: ids }, businessId });
  const byId = Object.fromEntries(products.map((p) => [p._id, p]));
  const lines = items.map((i) => {
    const p = byId[i.productId];
    if (!p) throw unprocessable('A product in the cart no longer exists');
    if (p.status !== 'active') throw unprocessable(`${p.name} is not available for sale`);
    let qty = Number(i.qty);
    if (!(qty > 0) || !Number.isFinite(qty)) throw unprocessable(`Invalid quantity for ${p.name}`);
    qty = isWeightUnit(p.unit) || p.isWeighted ? round3(qty) : Math.floor(qty);
    if (qty <= 0) throw unprocessable(`Invalid quantity for ${p.name}`);
    let adj = 0; let variation = '';
    if (i.variation) {
      const v = p.variations.find((x) => x.name === i.variation);
      if (!v) throw unprocessable(`Unknown variation "${i.variation}" for ${p.name}`);
      adj = v.priceAdjustment || 0; variation = v.name;
    }
    const taxRate = p.taxRate ?? settings?.tax?.defaultRate ?? business?.taxRate ?? 0;
    return { product: p, qty, price: round2(p.sellingPrice + adj), taxRate: Number(taxRate) || 0, variation, serialIds: (i.serials || []).map((s) => s.id ?? s) };
  });

  const totals = calculateCart(lines.map((l) => ({ price: l.price, qty: l.qty, taxRate: l.taxRate })), discount, { pricesIncludeTax: !!settings?.tax?.pricesIncludeTax });
  const clean = payments.filter((p) => Number(p.amount) > 0);
  for (const p of clean) if (!PAYMENT_METHODS.includes(p.method)) throw unprocessable(`Unknown payment method "${p.method}"`);
  const amountPaid = round2(clean.reduce((a, p) => a + Number(p.amount), 0));
  const due = round2(Math.max(0, totals.total - amountPaid));
  if (due > 0 && !customer) throw new AppError('Payment is less than the total. Select a customer to record the balance on account.', 422, { code: 'UNDERPAID' });
  const nonCash = clean.filter((p) => p.method !== 'cash').reduce((a, p) => a + Number(p.amount), 0);
  if (nonCash > totals.total + 0.001) throw unprocessable('Card / bank amounts cannot exceed the total');
  const change = round2(Math.max(0, amountPaid - totals.total));

  return runUnit(async (uow) => {
    // invoice number: atomic increment, so concurrent checkouts never share a number
    const st = await Settings.findOneAndUpdate({ _id: businessId }, { $inc: { 'invoice.nextNumber': 1 } }, { new: false, ...uow.opts });
    const number = st?.invoice?.nextNumber || 1001;
    const invoiceNo = `${st?.invoice?.prefix || 'INV-'}${number}`;
    const saleId = (await import('../utils/helpers.js')).genId('sal');
    const soldAt = new Date();
    let needsDelivery = false; let needsInstall = false;

    const out = [];
    for (const l of lines) {
      const p = l.product;
      if (p.requiresDelivery) needsDelivery = true;
      if (p.requiresInstallation) needsInstall = true;
      const line = { productId: p._id, name: p.name, sku: p.sku, unit: p.unit, qty: l.qty, price: l.price, costPrice: p.costPrice, taxRate: l.taxRate, discount: 0, variation: l.variation, serials: [], batchAllocations: [], returnedQty: 0 };
      if (p.trackSerial) {
        if (l.serialIds.length !== l.qty) throw unprocessable(`Select ${l.qty} serial number(s) for ${p.name}`);
        if (new Set(l.serialIds).size !== l.serialIds.length) throw unprocessable('A serial number was selected twice');
        for (const sid of l.serialIds) {
          const base = await Serial.findOne({ _id: sid, businessId, productId: p._id }, null, uow.opts);
          const ser = await Serial.findOneAndUpdate(
            { _id: sid, businessId, productId: p._id, branchId, status: 'in_stock' },
            { $set: { status: 'sold', saleId, soldAt, customerId: customer?._id || null, warrantyExpiry: base?.warrantyMonths ? addMonths(soldAt, base.warrantyMonths) : null } },
            { new: true, ...uow.opts },
          );
          if (!ser) throw unprocessable(`Serial ${base?.serial || sid} is not available`);
          uow.onRollback(() => Serial.updateOne({ _id: sid }, { $set: { status: 'in_stock', saleId: null, soldAt: null, customerId: null, warrantyExpiry: null } }));
          line.serials.push({ id: ser._id, serial: ser.serial, imei: ser.imei });
        }
      }
      const after = await changeStock(uow, { businessId, productId: p._id, branchId, delta: -l.qty, allowNegative });
      if (p.trackBatch) line.batchAllocations = await consumeBatches(uow, { businessId, productId: p._id, branchId, qty: l.qty });
      await logMovement(uow, { businessId, productId: p._id, branchId, type: 'sale', qty: -l.qty, reference: invoiceNo, userName: user.name, balanceAfter: after.stock?.[branchId] ?? null });
      out.push(line);
    }

    if (customer) {
      await Customer.updateOne({ _id: customer._id }, { $inc: { totalSpent: totals.total, balance: due } }, uow.opts);
      uow.onRollback(() => Customer.updateOne({ _id: customer._id }, { $inc: { totalSpent: -totals.total, balance: -due } }));
    }

    const [sale] = await Sale.create([{
      _id: saleId, businessId, branchId, invoiceNo,
      customerId: customer?._id || null, customerName: customer?.name || 'Walk-in Customer',
      cashierId: user._id, cashierName: user.name, items: out,
      subtotal: totals.subtotal, discountTotal: totals.discountTotal, discountType: discount?.type === 'fixed' ? 'fixed' : 'percent', discountValue: Number(discount?.value) || 0,
      taxTotal: totals.taxTotal, taxBreakdown: totals.taxBreakdown, total: totals.total,
      payments: clean.map((p) => ({ method: p.method, amount: round2(p.amount), reference: String(p.reference || '').slice(0, 80) })),
      paymentMethod: clean.length > 1 ? 'split' : clean[0]?.method || 'credit',
      amountPaid, change, amountDue: due,
      paymentStatus: due > 0 ? (amountPaid > 0 ? 'partial' : 'unpaid') : 'paid',
      status: 'completed', pricesIncludeTax: !!settings?.tax?.pricesIncludeTax, note: String(note).slice(0, 500), currency: business?.currency,
      delivery: needsDelivery ? { status: 'pending', address: customer?.address || '', scheduledAt: null } : null,
      installation: needsInstall ? { status: 'pending', technician: '', scheduledAt: null, notes: '' } : null,
    }], uow.opts);
    uow.onRollback(() => Sale.deleteOne({ _id: saleId }));
    return sale;
  });
}

/** payload: { items:[{productId, qty, variation?, serialIds?}], refundMethod, reason, restock } */
export async function processReturn(user, saleId, payload) {
  const businessId = user.businessId;
  const { items = [], refundMethod = 'cash', reason = '', restock = true } = payload;
  if (!items.some((i) => Number(i.qty) > 0 || i.serialIds?.length)) throw unprocessable('Select at least one item to return');
  const sale = await Sale.findOne({ _id: saleId, businessId });
  if (!sale) throw notFound('Sale');
  assertBranchAccess(user, sale.branchId);
  if (sale.status === 'returned') throw unprocessable('This sale has already been fully returned');

  return runUnit(async (uow) => {
    const saleItems = JSON.parse(JSON.stringify(sale.items));
    const ratio = sale.subtotal ? (sale.subtotal - sale.discountTotal) / sale.subtotal : 1;
    const returnNo = `RET-${Date.now().toString().slice(-6)}`;
    const lines = [];
    for (const ri of items) {
      if (!(Number(ri.qty) > 0) && !ri.serialIds?.length) continue;
      const line = saleItems.find((l) => l.productId === ri.productId && (ri.variation === undefined || l.variation === ri.variation));
      if (!line) throw unprocessable('Item not part of this sale');
      const maxQty = round3(line.qty - (line.returnedQty || 0));
      const qty = line.serials?.length ? (ri.serialIds || []).length : round3(ri.qty);
      if (qty <= 0 || qty > maxQty + 1e-9) throw unprocessable(`Invalid return quantity for ${line.name} (max ${maxQty})`);
      line.returnedQty = round3((line.returnedQty || 0) + qty);
      const base = line.price * qty * ratio;
      const taxIncl = sale.pricesIncludeTax;
      const amount = round2(taxIncl ? base : base + base * (line.taxRate / 100));
      const serialObjs = [];
      for (const sid of ri.serialIds || []) {
        if (!line.serials.some((s) => s.id === sid)) throw unprocessable('Serial does not belong to this sale line');
        if ((line.returnedSerials ||= []).includes(sid)) throw unprocessable('Serial was already returned');
        const prev = await Serial.findOneAndUpdate(
          { _id: sid, businessId, saleId },
          { $set: restock ? { status: 'in_stock', saleId: null, soldAt: null, customerId: null, warrantyExpiry: null, branchId: sale.branchId } : { status: 'defective' } },
          { new: false, ...uow.opts },
        );
        if (!prev) throw unprocessable('Serial is not part of this sale');
        uow.onRollback(() => Serial.updateOne({ _id: sid }, { $set: { status: prev.status, saleId: prev.saleId, soldAt: prev.soldAt, customerId: prev.customerId, warrantyExpiry: prev.warrantyExpiry, branchId: prev.branchId } }));
        line.returnedSerials.push(sid);
        serialObjs.push({ id: prev._id, serial: prev.serial });
      }
      if (restock) {
        const product = await Product.findOne({ _id: line.productId, businessId }, null, uow.opts);
        if (product) {
          const after = await changeStock(uow, { businessId, productId: line.productId, branchId: sale.branchId, delta: qty });
          if (product.trackBatch) {
            const alloc = line.batchAllocations?.[0];
            await addBatch(uow, { businessId, productId: line.productId, branchId: sale.branchId, qty, batchNo: alloc?.batchNo || 'RETURNS', expiryDate: alloc?.expiryDate || null, costPrice: line.costPrice });
          }
          await logMovement(uow, { businessId, productId: line.productId, branchId: sale.branchId, type: 'return', qty, reference: returnNo, note: reason || `Return on ${sale.invoiceNo}`, userName: user.name, balanceAfter: after.stock?.[sale.branchId] ?? null });
        }
      }
      lines.push({ productId: line.productId, name: line.name, qty, amount, serials: serialObjs });
    }
    if (!lines.length) throw unprocessable('Select at least one item to return');
    const refundAmount = round2(lines.reduce((a, l) => a + l.amount, 0));
    if (round2(sale.refundedTotal + refundAmount) > sale.total + 0.01) throw unprocessable('Refund would exceed the sale total');
    const fully = saleItems.every((l) => round3(l.returnedQty || 0) >= l.qty - 1e-9);
    await casUpdate(Sale, sale, {
      items: saleItems, status: fully ? 'returned' : 'partially_returned', paymentStatus: fully ? 'refunded' : 'partially_refunded',
      refundedTotal: round2(sale.refundedTotal + refundAmount),
    }, uow, 'Sale');
    if (sale.customerId) {
      const dec = refundMethod === 'credit' ? refundAmount : 0;
      await Customer.updateOne({ _id: sale.customerId, businessId }, { $inc: { balance: -dec, totalSpent: -refundAmount } }, uow.opts);
      uow.onRollback(() => Customer.updateOne({ _id: sale.customerId }, { $inc: { balance: dec, totalSpent: refundAmount } }));
    }
    const [rec] = await Return.create([{ businessId, branchId: sale.branchId, saleId, invoiceNo: sale.invoiceNo, returnNo, customerName: sale.customerName, items: lines, refundAmount, refundMethod, reason: String(reason).slice(0, 300), restock, processedBy: user.name }], uow.opts);
    uow.onRollback(() => Return.deleteOne({ _id: rec._id }));
    return rec;
  });
}

export async function updateFulfillment(user, saleId, { delivery, installation }) {
  const sale = await Sale.findOne({ _id: saleId, businessId: user.businessId });
  if (!sale) throw notFound('Sale');
  const allowedStatus = ['pending', 'scheduled', 'in_transit', 'delivered', 'installed', 'completed', 'cancelled'];
  const clean = (obj) => {
    if (obj?.status && !allowedStatus.includes(obj.status)) throw unprocessable('Invalid fulfillment status');
    const { status, address, scheduledAt, technician, notes } = obj;
    return Object.fromEntries(Object.entries({ status, address, scheduledAt, technician, notes }).filter(([, v]) => v !== undefined));
  };
  if (delivery) sale.delivery = { ...(sale.delivery || {}), ...clean(delivery) };
  if (installation) sale.installation = { ...(sale.installation || {}), ...clean(installation) };
  sale.markModified('delivery'); sale.markModified('installation');
  await sale.save();
  return sale;
}

export async function recordSalePayment(user, saleId, { amount, method = 'cash' }) {
  if (!PAYMENT_METHODS.includes(method) || method === 'credit') throw unprocessable('Invalid payment method');
  const amt = round2(amount);
  const sale = await Sale.findOne({ _id: saleId, businessId: user.businessId });
  if (!sale) throw notFound('Sale');
  if (!(amt > 0) || amt > (sale.amountDue || 0) + 0.001) throw unprocessable(`Payment must be between 0 and ${sale.amountDue}`);
  return runUnit(async (uow) => {
    const due = round2(sale.amountDue - amt);
    await casUpdate(Sale, sale, {
      payments: [...sale.payments, { method, amount: amt, reference: 'Balance payment', paidAt: new Date().toISOString() }],
      amountPaid: round2(sale.amountPaid + amt), amountDue: due, paymentStatus: due <= 0 ? 'paid' : 'partial',
    }, uow, 'Sale');
    if (sale.customerId) {
      await Customer.updateOne({ _id: sale.customerId, businessId: user.businessId }, { $inc: { balance: -amt } }, uow.opts);
      uow.onRollback(() => Customer.updateOne({ _id: sale.customerId }, { $inc: { balance: amt } }));
    }
    return Sale.findById(sale._id, null, uow.opts);
  });
}

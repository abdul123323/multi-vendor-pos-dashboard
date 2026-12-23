import { Sale, Return, Serial, Batch, Movement, Transfer, Purchase, Customer, Supplier, CustomerPayment, SupplierPayment, Settings, Branch } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { notFound, unprocessable } from '../utils/AppError.js';
import { round2 } from '../utils/helpers.js';
import { runList, toApi } from '../utils/query.js';
import { runUnit } from '../utils/unitOfWork.js';
import * as inv from '../services/inventoryService.js';
import * as sales from '../services/salesService.js';
import * as pur from '../services/purchaseService.js';
import { getDashboard, getReport } from '../services/reportService.js';

const scope = (req) => ({ businessId: req.tenantId });
const pickBranch = (req) => ({ ...(req.user.role === 'cashier' && req.user.branchId ? { branchId: req.user.branchId } : {}) });

// ---------------- Sales ----------------
export const salesCtl = {
  list: asyncHandler(async (req, res) => {
    const filter = { ...scope(req), ...pickBranch(req) };
    if (req.query.customerId) filter.customerId = String(req.query.customerId);
    if (req.query.paymentStatus) filter.paymentStatus = String(req.query.paymentStatus);
    if (req.query.status) filter.status = String(req.query.status);
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(`${String(req.query.to).slice(0, 10)}T23:59:59.999Z`);
    }
    const { data, meta } = await runList(Sale, filter, req, { searchFields: ['invoiceNo', 'customerName', 'cashierName'], filters: ['branchId'] });
    ok(res, data, 200, meta);
  }),
  get: asyncHandler(async (req, res) => {
    const sale = await Sale.findOne({ _id: req.params.id, ...scope(req), ...pickBranch(req) });
    if (!sale) throw notFound('Sale');
    const returns = (await Return.find({ saleId: sale._id, ...scope(req) }).lean()).map(toApi);
    ok(res, { ...sale.toJSON(), returns });
  }),
  create: asyncHandler(async (req, res) => created(res, (await sales.createSale(req.user, req.body)).toJSON())),
  processReturn: asyncHandler(async (req, res) => created(res, (await sales.processReturn(req.user, req.params.id, req.body)).toJSON())),
  listReturns: asyncHandler(async (req, res) => {
    const { data, meta } = await runList(Return, { ...scope(req), ...pickBranch(req) }, req, { searchFields: ['returnNo', 'invoiceNo', 'customerName'] });
    ok(res, data, 200, meta);
  }),
  updateFulfillment: asyncHandler(async (req, res) => ok(res, (await sales.updateFulfillment(req.user, req.params.id, req.body)).toJSON())),
  recordPayment: asyncHandler(async (req, res) => ok(res, (await sales.recordSalePayment(req.user, req.params.id, req.body)).toJSON())),
};

// ---------------- Inventory ----------------
const listOf = (Model, opts) => asyncHandler(async (req, res) => {
  const { data, meta } = await runList(Model, scope(req), req, opts);
  ok(res, data, 200, meta);
});
export const inventoryCtl = {
  listBatches: listOf(Batch, { searchFields: ['batchNo'], filters: ['productId', 'branchId'], defaultSort: 'expiryDate' }),
  listSerials: listOf(Serial, { searchFields: ['serial', 'imei'], filters: ['productId', 'branchId', 'status'], defaultSort: '-receivedAt' }),
  listMovements: listOf(Movement, { searchFields: ['reference', 'note'], filters: ['productId', 'branchId', 'type'] }),
  listTransfers: listOf(Transfer, { searchFields: ['reference'], filters: ['fromBranchId', 'toBranchId'] }),
  adjust: asyncHandler(async (req, res) => created(res, await inv.adjustStock(req.user, req.body))),
  writeOffBatch: asyncHandler(async (req, res) => ok(res, (await inv.writeOffBatch(req.user, req.params.id, req.body?.reason)).toJSON())),
  transfer: asyncHandler(async (req, res) => created(res, (await inv.transferStock(req.user, req.body)).toJSON())),
  updateSerial: asyncHandler(async (req, res) => ok(res, (await inv.updateSerial(req.user, req.params.id, req.body)).toJSON())),
};

// ---------------- Purchases ----------------
export const purchaseCtl = {
  list: listOf(Purchase, { searchFields: ['poNumber', 'supplierName'], filters: ['status', 'branchId', 'supplierId', 'paymentStatus'] }),
  get: asyncHandler(async (req, res) => { const p = await Purchase.findOne({ _id: req.params.id, ...scope(req) }); if (!p) throw notFound('Purchase'); ok(res, p.toJSON()); }),
  create: asyncHandler(async (req, res) => created(res, (await pur.createPurchase(req.user, req.body)).toJSON())),
  update: asyncHandler(async (req, res) => ok(res, (await pur.updatePurchase(req.user, req.params.id, req.body)).toJSON())),
  receive: asyncHandler(async (req, res) => ok(res, (await pur.receivePurchase(req.user, req.params.id, req.body)).toJSON())),
  setStatus: asyncHandler(async (req, res) => ok(res, (await pur.setPurchaseStatus(req.user, req.params.id, req.body.status)).toJSON())),
  recordPayment: asyncHandler(async (req, res) => ok(res, (await pur.recordPurchasePayment(req.user, req.params.id, req.body)).toJSON())),
  remove: asyncHandler(async (req, res) => {
    const po = await Purchase.findOne({ _id: req.params.id, ...scope(req) });
    if (!po) throw notFound('Purchase');
    if (!['draft', 'cancelled'].includes(po.status)) throw unprocessable('Only draft or cancelled purchases can be deleted');
    await po.deleteOne();
    ok(res, { id: po._id });
  }),
};

// ---------------- Customer / supplier extras ----------------
async function applyPartyPayment(Party, Payment, field, req, label) {
  const amt = round2(req.body.amount);
  if (!(amt > 0)) throw unprocessable('Amount must be positive', { amount: 'Must be greater than zero' });
  const method = ['cash', 'card', 'bank'].includes(req.body.method) ? req.body.method : 'cash';
  return runUnit(async (uow) => {
    const party = await Party.findOneAndUpdate({ _id: req.params.id, ...scope(req) }, { $inc: { balance: -amt } }, { new: true, ...uow.opts });
    if (!party) throw notFound(label);
    uow.onRollback(() => Party.updateOne({ _id: party._id }, { $inc: { balance: amt } }));
    const [p] = await Payment.create([{ businessId: req.tenantId, [field]: party._id, amount: amt, method, note: String(req.body.note || '').slice(0, 300) }], uow.opts);
    uow.onRollback(() => Payment.deleteOne({ _id: p._id }));
    return party;
  });
}
export const partyCtl = {
  customerHistory: asyncHandler(async (req, res) => {
    if (!(await Customer.exists({ _id: req.params.id, ...scope(req) }))) throw notFound('Customer');
    const salesList = (await Sale.find({ customerId: req.params.id, ...scope(req) }).sort('-createdAt').limit(1000).lean()).map(toApi);
    const returns = (await Return.find({ saleId: { $in: salesList.map((s) => s.id) }, ...scope(req) }).lean()).map(toApi);
    const payments = (await CustomerPayment.find({ customerId: req.params.id, ...scope(req) }).sort('-createdAt').lean()).map(toApi);
    ok(res, { sales: salesList, returns, payments });
  }),
  receivePayment: asyncHandler(async (req, res) => ok(res, (await applyPartyPayment(Customer, CustomerPayment, 'customerId', req, 'Customer')).toJSON())),
  supplierHistory: asyncHandler(async (req, res) => {
    if (!(await Supplier.exists({ _id: req.params.id, ...scope(req) }))) throw notFound('Supplier');
    const purchases = (await Purchase.find({ supplierId: req.params.id, ...scope(req) }).sort('-createdAt').lean()).map(toApi);
    const payments = (await SupplierPayment.find({ supplierId: req.params.id, ...scope(req) }).sort('-createdAt').lean()).map(toApi);
    ok(res, { purchases, payments });
  }),
  makePayment: asyncHandler(async (req, res) => ok(res, (await applyPartyPayment(Supplier, SupplierPayment, 'supplierId', req, 'Supplier')).toJSON())),
};

// ---------------- Reports ----------------
export const reportCtl = {
  dashboard: asyncHandler(async (req, res) => ok(res, await getDashboard(req.tenantId, req.query))),
  report: asyncHandler(async (req, res) => ok(res, await getReport(req.tenantId, req.params.type, req.query))),
};

// ---------------- Settings ----------------
const SECTIONS = ['store', 'tax', 'invoice', 'receipt', 'barcode', 'notifications'];
export const settingsCtl = {
  get: asyncHandler(async (req, res) => {
    const s = await Settings.findById(req.tenantId);
    if (!s) throw notFound('Settings');
    ok(res, s.toJSON());
  }),
  update: asyncHandler(async (req, res) => {
    const { section } = req.params;
    if (!SECTIONS.includes(section)) throw unprocessable(`Unknown settings section "${section}"`);
    const body = req.body && typeof req.body === 'object' && !Array.isArray(req.body) ? req.body : null;
    if (!body) throw unprocessable('Settings must be an object');
    const set = {};
    // invoice.nextNumber may only grow (never reuse numbers) and is validated
    for (const [k, v] of Object.entries(body)) {
      if (k.startsWith('$') || k.includes('.')) continue;
      if (section === 'invoice' && k === 'nextNumber') {
        const cur = await Settings.findById(req.tenantId, 'invoice').lean();
        if (!Number.isInteger(Number(v)) || Number(v) < (cur?.invoice?.nextNumber || 1)) throw unprocessable('Next invoice number cannot be lowered', { nextNumber: 'Cannot be lower than the current number' });
      }
      set[`${section}.${k}`] = v;
    }
    const s = await Settings.findOneAndUpdate({ _id: req.tenantId }, { $set: set }, { new: true });
    if (!s) throw notFound('Settings');
    ok(res, s.toJSON());
  }),
};
export { Branch };

import { Product, Batch, Serial, Sale, Category, Brand, Branch } from '../models/index.js';
import { AppError, notFound, unprocessable } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { pick, genId, round3 } from '../utils/helpers.js';
import { runList } from '../utils/query.js';
import { runUnit } from '../utils/unitOfWork.js';
import { addBatch, logMovement } from '../services/stockService.js';
import { assertOwned } from './entities.js';
import { generateEan13 } from '../utils/barcode.js';

const FIELDS = ['name', 'sku', 'barcode', 'description', 'categoryId', 'subcategoryId', 'brandId', 'costPrice', 'sellingPrice', 'taxRate', 'unit', 'isWeighted', 'minStock', 'images', 'status', 'trackSerial', 'trackImei', 'trackBatch', 'shelfLifeDays', 'warrantyMonths', 'requiresInstallation', 'requiresDelivery', 'variations'];
const BULK_FIELDS = ['status', 'categoryId', 'subcategoryId', 'brandId', 'minStock', 'taxRate'];
const lower = (s) => String(s || '').trim().toLowerCase();

async function assertUnique(businessId, data, excludeId) {
  const others = await Product.find({ businessId, _id: { $ne: excludeId || null } }, 'sku barcode variations').lean();
  if (data.sku && others.some((p) => lower(p.sku) === lower(data.sku))) throw unprocessable('SKU already exists', { sku: 'SKU must be unique' }, 'DUPLICATE');
  const codes = [data.barcode, ...(data.variations || []).map((v) => v.barcode)].filter(Boolean).map(lower);
  if (new Set(codes).size !== codes.length) throw unprocessable('Duplicate barcode within this product', { barcode: 'Barcodes must be unique' }, 'DUPLICATE');
  if (codes.length && others.some((p) => codes.includes(lower(p.barcode)) || p.variations?.some((v) => v.barcode && codes.includes(lower(v.barcode))))) {
    throw unprocessable('Barcode already assigned to another product', { barcode: 'Barcode must be unique' }, 'DUPLICATE');
  }
}

async function assertRefs(businessId, data) {
  if (data.categoryId) await assertOwned(Category, data.categoryId, businessId, 'Category');
  if (data.subcategoryId) await assertOwned(Category, data.subcategoryId, businessId, 'Category');
  if (data.brandId) await assertOwned(Brand, data.brandId, businessId, 'Brand');
}

const normalise = (d) => {
  if (d.variations) d.variations = d.variations.map((v) => ({ ...pick(v, ['name', 'sku', 'barcode', 'priceAdjustment']), id: v.id || genId('var') }));
  if (d.unit && ['kg', 'g', 'l'].includes(d.unit)) d.isWeighted = true;
  if (d.trackSerial) d.trackBatch = false;
  return d;
};

export const list = asyncHandler(async (req, res) => {
  const { data, meta } = await runList(Product, { businessId: req.tenantId }, req, { searchFields: ['name', 'sku', 'barcode'], filters: ['status', 'categoryId', 'brandId'], defaultSort: '-createdAt' });
  ok(res, data, 200, meta);
});

export const get = asyncHandler(async (req, res) => {
  const p = await Product.findOne({ _id: req.params.id, businessId: req.tenantId });
  if (!p) throw notFound('Product');
  ok(res, p.toJSON());
});

/** body.openingStock: { branchId, qty, batchNo?, expiryDate? } (non-serialized products only) */
export const create = asyncHandler(async (req, res) => {
  const businessId = req.tenantId;
  const data = normalise(pick(req.body, FIELDS));
  await assertUnique(businessId, data);
  await assertRefs(businessId, data);
  const opening = req.body.openingStock;
  const qty = round3(Number(opening?.qty || 0));
  if (qty > 0) await assertOwned(Branch, opening.branchId, businessId, 'Branch');

  const product = await runUnit(async (uow) => {
    const [p] = await Product.create([{ ...data, businessId, stock: {} }], uow.opts);
    uow.onRollback(() => Product.deleteOne({ _id: p._id }));
    if (qty > 0 && !p.trackSerial) {
      const key = `stock.${opening.branchId}`;
      await Product.updateOne({ _id: p._id }, { $set: { [key]: qty } }, uow.opts);
      if (p.trackBatch) await addBatch(uow, { businessId, productId: p._id, branchId: opening.branchId, qty, batchNo: opening.batchNo, expiryDate: opening.expiryDate || null, costPrice: p.costPrice });
      await logMovement(uow, { businessId, productId: p._id, branchId: opening.branchId, type: 'opening', qty, reference: 'OPENING', note: 'Opening stock on product creation', userName: req.user.name, balanceAfter: qty });
    }
    return Product.findById(p._id, null, uow.opts);
  });
  created(res, product.toJSON());
});

/** Stock is never editable here — use inventory adjustments (keeps the movement ledger honest). */
export const update = asyncHandler(async (req, res) => {
  const p = await Product.findOne({ _id: req.params.id, businessId: req.tenantId });
  if (!p) throw notFound('Product');
  const data = normalise(pick(req.body, FIELDS));
  if (data.variations) {
    // keep ids of variations that still exist (they are referenced by past sales via name) — new ones get ids
    const byName = new Map(p.variations.map((v) => [v.name, v.id]));
    data.variations = data.variations.map((v) => ({ ...v, id: v.id || byName.get(v.name) || genId('var') }));
  }
  await assertUnique(req.tenantId, { sku: data.sku ?? p.sku, barcode: data.barcode ?? p.barcode, variations: data.variations ?? p.variations }, p._id);
  await assertRefs(req.tenantId, data);
  p.set(data);
  await p.save();
  ok(res, p.toJSON());
});

async function removeOne(businessId, id) {
  const p = await Product.findOne({ _id: id, businessId });
  if (!p) throw notFound('Product');
  if (await Sale.exists({ businessId, 'items.productId': id })) {
    p.status = 'archived'; // keep history intact
    await p.save();
    return { id, archived: true };
  }
  await Promise.all([Product.deleteOne({ _id: id }), Batch.deleteMany({ businessId, productId: id }), Serial.deleteMany({ businessId, productId: id })]);
  return { id, archived: false };
}
export const remove = asyncHandler(async (req, res) => ok(res, await removeOne(req.tenantId, req.params.id)));
export const bulkRemove = asyncHandler(async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).slice(0, 500);
  const results = [];
  for (const id of ids) results.push(await removeOne(req.tenantId, id));
  ok(res, results);
});
export const bulkUpdate = asyncHandler(async (req, res) => {
  const ids = (Array.isArray(req.body.ids) ? req.body.ids : []).slice(0, 500);
  const patch = pick(req.body.patch, BULK_FIELDS);
  if (!Object.keys(patch).length) throw unprocessable('Nothing to update');
  await assertRefs(req.tenantId, patch);
  await Product.updateMany({ _id: { $in: ids }, businessId: req.tenantId }, { $set: patch }, { runValidators: true });
  ok(res, (await Product.find({ _id: { $in: ids }, businessId: req.tenantId })).map((d) => d.toJSON()));
});

// ---------------------------------------------------------------- barcodes
/** barcode -> variation barcode -> SKU / variation SKU -> serial -> IMEI */
export async function resolveCode(businessId, code) {
  const q = String(code || '').trim();
  if (!q) return null;
  const ci = { locale: 'en', strength: 2 };
  const base = { businessId, status: { $ne: 'archived' } };
  let p = await Product.findOne({ ...base, barcode: q }).collation(ci);
  if (p) return { product: p.toJSON(), variation: null, serial: null, matchedBy: 'barcode' };
  p = await Product.findOne({ ...base, 'variations.barcode': q }).collation(ci);
  if (p) return { product: p.toJSON(), variation: p.variations.find((v) => lower(v.barcode) === lower(q)), serial: null, matchedBy: 'variation barcode' };
  p = await Product.findOne({ ...base, sku: q }).collation(ci);
  if (p) return { product: p.toJSON(), variation: null, serial: null, matchedBy: 'SKU' };
  p = await Product.findOne({ ...base, 'variations.sku': q }).collation(ci);
  if (p) return { product: p.toJSON(), variation: p.variations.find((v) => lower(v.sku) === lower(q)), serial: null, matchedBy: 'variation SKU' };
  const s = await Serial.findOne({ businessId, $or: [{ serial: q }, { imei: q }] }).collation(ci);
  if (s) {
    const prod = await Product.findOne({ ...base, _id: s.productId });
    if (prod) return { product: prod.toJSON(), variation: null, serial: s.toJSON(), matchedBy: s.imei === q ? 'IMEI' : 'serial number' };
  }
  return null;
}
export const lookup = asyncHandler(async (req, res) => ok(res, await resolveCode(req.tenantId, req.params.code)));
export const generateBarcode = asyncHandler(async (req, res) => {
  const prefix = String(req.query.prefix || '200').replace(/\D/g, '').slice(0, 6) || '200';
  const taken = new Set((await Product.find({ businessId: req.tenantId }, 'barcode variations.barcode').lean()).flatMap((p) => [p.barcode, ...(p.variations || []).map((v) => v.barcode)]));
  let code; let tries = 0;
  do { code = generateEan13(prefix); tries += 1; } while (taken.has(code) && tries < 50);
  if (taken.has(code)) throw new AppError('Could not generate a unique barcode, try again', 500);
  ok(res, code);
});

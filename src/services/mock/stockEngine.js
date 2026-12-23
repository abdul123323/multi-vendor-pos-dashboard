/**
 * Mock stock engine. Operates on a db.transaction() draft so product stock,
 * batches, serials and movements stay consistent. Real backends perform the
 * same logic server-side; this module disappears with the mock layer.
 */
import { AppError } from '@/api/errorHandler';
import { round2, uid } from '@/utils/helpers';

const nowIso = () => new Date().toISOString();

export function logMovement(draft, { businessId, productId, branchId, type, qty, reference = '', note = '', userName = 'System' }) {
  const product = draft.products.find((p) => p.id === productId);
  draft.movements.unshift({
    id: uid('mv'), businessId, productId, branchId, type, qty: round2(qty), reference, note, userName,
    balanceAfter: product ? round2(product.stock?.[branchId] ?? 0) : null,
    createdAt: nowIso(),
  });
}

/** Change product stock by delta (positive or negative), enforcing non-negative stock */
export function changeStock(draft, productId, branchId, delta, { allowNegative = false } = {}) {
  const product = draft.products.find((p) => p.id === productId);
  if (!product) throw new AppError('Product not found', { status: 404 });
  const current = Number(product.stock?.[branchId] ?? 0);
  const next = round2(current + delta);
  if (next < 0 && !allowNegative) {
    throw new AppError(`Insufficient stock for ${product.name} (available ${current})`, { status: 422, code: 'INSUFFICIENT_STOCK' });
  }
  product.stock = { ...(product.stock || {}), [branchId]: next };
  product.updatedAt = nowIso();
  return product;
}

/**
 * Deduct quantity from batches using FEFO (first-expiry-first-out), falling
 * back to FIFO for batches without expiry. Returns allocations.
 */
export function consumeBatches(draft, productId, branchId, qty) {
  const batches = draft.batches
    .filter((b) => b.productId === productId && b.branchId === branchId && b.qty > 0)
    .sort((a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999') || (a.receivedAt || '').localeCompare(b.receivedAt || ''));
  let remaining = round2(qty);
  const allocations = [];
  for (const b of batches) {
    if (remaining <= 0) break;
    const take = round2(Math.min(b.qty, remaining));
    b.qty = round2(b.qty - take);
    remaining = round2(remaining - take);
    allocations.push({ batchId: b.id, batchNo: b.batchNo, expiryDate: b.expiryDate, qty: take });
  }
  return allocations; // any remainder came from untracked/legacy stock
}

export function addBatch(draft, { businessId, productId, branchId, qty, batchNo, expiryDate, manufactureDate, costPrice }) {
  const existing = draft.batches.find((b) => b.productId === productId && b.branchId === branchId && b.batchNo === batchNo);
  if (existing) {
    existing.qty = round2(existing.qty + qty);
    existing.initialQty = round2((existing.initialQty || 0) + qty);
    return existing;
  }
  const rec = {
    id: uid('bat'), businessId, productId, branchId, batchNo: batchNo || `B${Date.now().toString().slice(-6)}`,
    expiryDate: expiryDate || null, manufactureDate: manufactureDate || null, receivedAt: nowIso(),
    qty: round2(qty), initialQty: round2(qty), costPrice: costPrice ?? null,
  };
  draft.batches.unshift(rec);
  return rec;
}

export function addSerials(draft, { businessId, productId, branchId, serials, warrantyMonths = 0, purchaseId = null }) {
  return serials.map(({ serial, imei = '' }) => {
    const s = String(serial).trim();
    if (!s) throw new AppError('Serial number cannot be empty', { status: 422 });
    if (draft.serials.some((x) => x.businessId === businessId && x.serial.toLowerCase() === s.toLowerCase())) {
      throw new AppError(`Serial ${s} already exists`, { status: 422, code: 'DUPLICATE_SERIAL' });
    }
    if (imei && draft.serials.some((x) => x.businessId === businessId && x.imei === imei)) {
      throw new AppError(`IMEI ${imei} already exists`, { status: 422, code: 'DUPLICATE_IMEI' });
    }
    const rec = {
      id: uid('ser'), businessId, productId, branchId, serial: s, imei, status: 'in_stock', warrantyMonths,
      receivedAt: nowIso(), saleId: null, soldAt: null, warrantyExpiry: null, customerId: null, purchaseId,
    };
    draft.serials.unshift(rec);
    return rec;
  });
}

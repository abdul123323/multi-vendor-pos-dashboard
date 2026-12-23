import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realProductService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId, getUserName } from './session';
import { addBatch, logMovement } from './mock/stockEngine';
import { uid } from '@/utils/helpers';

const scoped = (p) => p.businessId === getBusinessId();

function assertUnique(data, excludeId) {
  const others = db.where('products', (p) => scoped(p) && p.id !== excludeId);
  const lower = (s) => String(s || '').trim().toLowerCase();
  if (others.some((p) => lower(p.sku) === lower(data.sku))) {
    throw new AppError('SKU already exists', { status: 422, fieldErrors: { sku: 'SKU must be unique' } });
  }
  if (data.barcode && others.some((p) => lower(p.barcode) === lower(data.barcode) || p.variations?.some((v) => lower(v.barcode) === lower(data.barcode)))) {
    throw new AppError('Barcode already assigned to another product', { status: 422, fieldErrors: { barcode: 'Barcode must be unique' } });
  }
}

const mock = {
  async list() {
    await delay();
    return db.where('products', scoped);
  },

  async get(id) {
    await delay();
    const p = db.findOrFail('products', id, 'Product');
    if (!scoped(p)) throw new AppError('Product not found', { status: 404 });
    return p;
  },

  /**
   * data.openingStock: { branchId, qty, batchNo?, expiryDate? } (optional, non-serialized only)
   */
  async create(data) {
    await delay(400);
    assertUnique(data);
    const businessId = getBusinessId();
    const { openingStock, ...rest } = data;
    const id = uid('prd');
    const product = {
      ...rest,
      id,
      businessId,
      stock: {},
      variations: (rest.variations || []).map((v) => ({ ...v, id: v.id || uid('var') })),
    };
    return db.transaction(['products', 'batches', 'movements'], (draft) => {
      draft.products.unshift({ ...product, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
      const qty = Number(openingStock?.qty || 0);
      if (qty > 0 && openingStock.branchId && !product.trackSerial) {
        draft.products[0].stock = { [openingStock.branchId]: qty };
        if (product.trackBatch) {
          addBatch(draft, { businessId, productId: id, branchId: openingStock.branchId, qty, batchNo: openingStock.batchNo, expiryDate: openingStock.expiryDate, costPrice: product.costPrice });
        }
        logMovement(draft, { businessId, productId: id, branchId: openingStock.branchId, type: 'opening', qty, reference: 'OPENING', note: 'Opening stock on product creation', userName: getUserName() });
      }
      return draft.products[0];
    });
  },

  async update(id, data) {
    await delay(400);
    assertUnique(data, id);
    // Stock cannot be edited directly — use inventory adjustments.
    const { stock, openingStock, businessId, ...rest } = data;
    return db.update('products', id, (p) => ({
      ...p,
      ...rest,
      variations: (rest.variations || p.variations || []).map((v) => ({ ...v, id: v.id || uid('var') })),
    }));
  },

  async remove(id) {
    await delay(300);
    if (db.where('sales', (s) => s.items.some((i) => i.productId === id)).length) {
      // keep history intact: archive instead of hard delete
      db.update('products', id, { status: 'archived' });
      return { id, archived: true };
    }
    db.remove('products', id);
    db.removeWhere('batches', (b) => b.productId === id);
    db.removeWhere('serials', (s) => s.productId === id);
    return { id, archived: false };
  },

  async bulkRemove(ids) {
    const results = [];
    for (const id of ids) results.push(await mock.remove(id));
    return results;
  },

  async bulkUpdate(ids, patch) {
    await delay(300);
    return ids.map((id) => db.update('products', id, patch));
  },
};

export const productService = API_CONFIG.useMock ? mock : realProductService;

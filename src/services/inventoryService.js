import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realInventoryService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId, getUserName } from './session';
import { addBatch, addSerials, changeStock, consumeBatches, logMovement } from './mock/stockEngine';
import { round2, uid } from '@/utils/helpers';

const scoped = (r) => r.businessId === getBusinessId();
const STOCK_COLLECTIONS = ['products', 'batches', 'serials', 'movements'];

const mock = {
  async listBatches() {
    await delay();
    return db.where('batches', scoped);
  },
  async listSerials() {
    await delay();
    return db.where('serials', scoped);
  },
  async listMovements() {
    await delay();
    return db.where('movements', scoped).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },
  async listTransfers() {
    await delay();
    return db.where('transfers', scoped).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  },

  /**
   * Stock adjustment / stock in / stock out.
   * payload: { productId, branchId, direction: 'in'|'out', qty, kind: 'adjustment'|'stock', reason, note,
   *            batchNo?, expiryDate?, serials?: [{serial, imei}] (in), serialIds?: [] (out) }
   */
  async adjust(payload) {
    await delay(400);
    const businessId = getBusinessId();
    const { productId, branchId, direction, reason = '', note = '', kind = 'adjustment' } = payload;
    return db.transaction(STOCK_COLLECTIONS, (draft) => {
      const product = draft.products.find((p) => p.id === productId && p.businessId === businessId);
      if (!product) throw new AppError('Product not found', { status: 404 });
      let qty = round2(Number(payload.qty));
      if (product.trackSerial) {
        if (direction === 'in') {
          const entries = (payload.serials || []).filter((s) => s.serial?.trim());
          if (!entries.length) throw new AppError('Enter at least one serial number', { status: 422 });
          addSerials(draft, { businessId, productId, branchId, serials: entries, warrantyMonths: product.warrantyMonths });
          qty = entries.length;
        } else {
          const ids = payload.serialIds || [];
          if (!ids.length) throw new AppError('Select the serial numbers to remove', { status: 422 });
          ids.forEach((id) => {
            const s = draft.serials.find((x) => x.id === id);
            if (!s || s.status !== 'in_stock' || s.branchId !== branchId) throw new AppError('Selected serial is not in stock at this branch', { status: 422 });
            s.status = reason.toLowerCase().includes('damage') || reason.toLowerCase().includes('defect') ? 'defective' : 'written_off';
          });
          qty = ids.length;
        }
      }
      if (!(qty > 0)) throw new AppError('Quantity must be greater than zero', { status: 422 });
      changeStock(draft, productId, branchId, direction === 'in' ? qty : -qty);
      if (product.trackBatch) {
        if (direction === 'in') addBatch(draft, { businessId, productId, branchId, qty, batchNo: payload.batchNo, expiryDate: payload.expiryDate, costPrice: product.costPrice });
        else consumeBatches(draft, productId, branchId, qty);
      }
      const type = kind === 'stock' ? (direction === 'in' ? 'stock_in' : 'stock_out') : direction === 'in' ? 'adjustment_in' : 'adjustment_out';
      const reference = `${kind === 'stock' ? 'STK' : 'ADJ'}-${Date.now().toString().slice(-6)}`;
      logMovement(draft, { businessId, productId, branchId, type, qty: direction === 'in' ? qty : -qty, reference, note: [reason, note].filter(Boolean).join(' — '), userName: getUserName() });
      return { reference, qty };
    });
  },

  /** Write off the remaining quantity of a batch (e.g. expired goods) */
  async writeOffBatch(batchId, reason = 'Expired') {
    await delay(300);
    const businessId = getBusinessId();
    return db.transaction(STOCK_COLLECTIONS, (draft) => {
      const batch = draft.batches.find((b) => b.id === batchId && b.businessId === businessId);
      if (!batch || batch.qty <= 0) throw new AppError('Batch has no remaining quantity', { status: 422 });
      const qty = batch.qty;
      changeStock(draft, batch.productId, batch.branchId, -qty, { allowNegative: true });
      batch.qty = 0;
      batch.writtenOff = true;
      logMovement(draft, { businessId, productId: batch.productId, branchId: batch.branchId, type: 'stock_out', qty: -qty, reference: batch.batchNo, note: `Batch write-off: ${reason}`, userName: getUserName() });
      return batch;
    });
  },

  /** payload: { fromBranchId, toBranchId, note, items: [{ productId, qty, serialIds? }] } */
  async transfer(payload) {
    await delay(500);
    const businessId = getBusinessId();
    const { fromBranchId, toBranchId, items, note = '' } = payload;
    if (fromBranchId === toBranchId) throw new AppError('Source and destination branches must differ', { status: 422 });
    if (!items?.length) throw new AppError('Add at least one product', { status: 422 });
    const reference = `TRF-${Date.now().toString().slice(-7)}`;
    const branches = db.where('branches', scoped);
    const toName = branches.find((b) => b.id === toBranchId)?.name;
    const fromName = branches.find((b) => b.id === fromBranchId)?.name;
    return db.transaction([...STOCK_COLLECTIONS, 'transfers'], (draft) => {
      const lines = items.map((it) => {
        const product = draft.products.find((p) => p.id === it.productId);
        if (!product) throw new AppError('Product not found', { status: 404 });
        let qty = round2(Number(it.qty));
        if (product.trackSerial) {
          const ids = it.serialIds || [];
          if (!ids.length) throw new AppError(`Select serial numbers for ${product.name}`, { status: 422 });
          ids.forEach((id) => {
            const s = draft.serials.find((x) => x.id === id);
            if (!s || s.status !== 'in_stock' || s.branchId !== fromBranchId) throw new AppError(`Serial not available at source branch`, { status: 422 });
            s.branchId = toBranchId;
          });
          qty = ids.length;
        }
        if (!(qty > 0)) throw new AppError(`Invalid quantity for ${product.name}`, { status: 422 });
        changeStock(draft, product.id, fromBranchId, -qty);
        changeStock(draft, product.id, toBranchId, qty);
        if (product.trackBatch) {
          const allocations = consumeBatches(draft, product.id, fromBranchId, qty);
          allocations.forEach((a) => addBatch(draft, { businessId, productId: product.id, branchId: toBranchId, qty: a.qty, batchNo: a.batchNo, expiryDate: a.expiryDate, costPrice: product.costPrice }));
        }
        logMovement(draft, { businessId, productId: product.id, branchId: fromBranchId, type: 'transfer_out', qty: -qty, reference, note: `To ${toName}`, userName: getUserName() });
        logMovement(draft, { businessId, productId: product.id, branchId: toBranchId, type: 'transfer_in', qty, reference, note: `From ${fromName}`, userName: getUserName() });
        return { productId: product.id, name: product.name, qty, serialIds: it.serialIds || [] };
      });
      const rec = { id: uid('trf'), businessId, reference, fromBranchId, toBranchId, items: lines, status: 'completed', note, createdBy: getUserName(), createdAt: new Date().toISOString() };
      draft.transfers.unshift(rec);
      return rec;
    });
  },

  async updateSerial(id, patch) {
    await delay(250);
    const { status, notes } = patch;
    return db.update('serials', id, { ...(status ? { status } : {}), ...(notes !== undefined ? { notes } : {}) });
  },
};

export const inventoryService = API_CONFIG.useMock ? mock : realInventoryService;

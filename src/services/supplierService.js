import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realSupplierService } from './realApi';
import { createMockCrud } from './mock/createMockCrud';
import { db, delay } from './mock/mockDb';
import { round2 } from '@/utils/helpers';

const crud = createMockCrud('suppliers', {
  prefix: 'sup',
  label: 'Supplier',
  unique: ['name'],
  beforeRemove: (id) => {
    if (db.where('purchases', (p) => p.supplierId === id && !['draft', 'cancelled'].includes(p.status)).length) {
      throw new AppError('Supplier has purchase history and cannot be deleted. Mark it inactive instead.', { status: 422 });
    }
  },
});

const mock = {
  ...crud,
  async create(data) {
    return crud.create({ balance: 0, status: 'active', ...data });
  },
  async history(id) {
    await delay();
    const purchases = db.where('purchases', (p) => p.supplierId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const payments = db.where('supplierPayments', (p) => p.supplierId === id);
    return { purchases, payments };
  },
  /** Pay the supplier towards the outstanding balance (not tied to a specific PO) */
  async makePayment(id, { amount, method, note }) {
    await delay(300);
    return db.transaction(['suppliers', 'supplierPayments'], (draft) => {
      const s = draft.suppliers.find((x) => x.id === id);
      const amt = round2(amount);
      if (!(amt > 0)) throw new AppError('Amount must be positive', { status: 422 });
      s.balance = round2((s.balance || 0) - amt);
      draft.supplierPayments.unshift({ id: `spay_${Date.now()}`, businessId: s.businessId, supplierId: id, amount: amt, method, note: note || '', createdAt: new Date().toISOString() });
      return s;
    });
  },
};

export const supplierService = API_CONFIG.useMock ? mock : realSupplierService;

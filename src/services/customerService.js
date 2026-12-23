import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realCustomerService } from './realApi';
import { createMockCrud } from './mock/createMockCrud';
import { db, delay } from './mock/mockDb';
import { round2 } from '@/utils/helpers';

const crud = createMockCrud('customers', {
  prefix: 'cus',
  label: 'Customer',
  unique: ['phone'],
  beforeRemove: (id) => {
    const c = db.find('customers', id);
    if (c && Math.abs(c.balance || 0) > 0.001) throw new AppError('Settle the outstanding balance before deleting this customer', { status: 422 });
  },
});

const mock = {
  ...crud,
  async create(data) {
    return crud.create({ balance: 0, totalSpent: 0, status: 'active', ...data });
  },
  async history(id) {
    await delay();
    const sales = db.where('sales', (s) => s.customerId === id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const saleIds = new Set(sales.map((s) => s.id));
    const returns = db.where('returns', (r) => saleIds.has(r.saleId));
    const payments = db.where('customerPayments', (p) => p.customerId === id);
    return { sales, returns, payments };
  },
  /** Receive a payment towards the customer's outstanding balance */
  async receivePayment(id, { amount, method, note }) {
    await delay(300);
    return db.transaction(['customers', 'customerPayments'], (draft) => {
      const c = draft.customers.find((x) => x.id === id);
      const amt = round2(amount);
      if (!(amt > 0)) throw new AppError('Amount must be positive', { status: 422 });
      c.balance = round2((c.balance || 0) - amt);
      draft.customerPayments.unshift({ id: `cpay_${Date.now()}`, businessId: c.businessId, customerId: id, amount: amt, method, note: note || '', createdAt: new Date().toISOString() });
      return c;
    });
  },
};

export const customerService = API_CONFIG.useMock ? mock : realCustomerService;

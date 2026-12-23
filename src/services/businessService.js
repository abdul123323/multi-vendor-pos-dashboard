import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realBusinessService, realPlanService, realSystemService } from './realApi';
import { db, delay, reset } from './mock/mockDb';
import { createMockCrud } from './mock/createMockCrud';
import { defaultSettings } from '@/mock-data/generators';
import { uid } from '@/utils/helpers';
import { getBusinessId } from './session';

/** Super-admin facing business management */
const mock = {
  async list() {
    await delay();
    const branches = db.all('branches');
    const users = db.all('users');
    const products = db.all('products');
    return db.all('businesses').map((b) => ({
      ...b,
      branchCount: branches.filter((x) => x.businessId === b.id).length,
      userCount: users.filter((x) => x.businessId === b.id).length,
      productCount: products.filter((x) => x.businessId === b.id).length,
    }));
  },

  async get(id) {
    await delay();
    const biz = db.findOrFail('businesses', id, 'Business');
    const branches = db.where('branches', (b) => b.businessId === id);
    const users = db.where('users', (u) => u.businessId === id).map(({ password, ...u }) => u);
    const sales = db.where('sales', (s) => s.businessId === id);
    return {
      ...biz,
      branches,
      users,
      stats: {
        products: db.where('products', (p) => p.businessId === id).length,
        customers: db.where('customers', (c) => c.businessId === id).length,
        sales: sales.length,
        revenue: sales.reduce((a, s) => a + s.total, 0),
      },
    };
  },

  /** Registers a business with its main branch, owner account and default settings */
  async create(data) {
    await delay(600);
    const { owner, ...bizData } = data;
    if (db.where('users', (u) => u.email.toLowerCase() === owner.email.toLowerCase()).length) {
      throw new AppError('A user with the owner email already exists', { status: 422, fieldErrors: { 'owner.email': 'Already in use' } });
    }
    const id = uid('biz');
    const renews = new Date();
    renews.setDate(renews.getDate() + 30);
    const biz = db.insert('businesses', {
      id, ...bizData, ownerName: owner.name, status: 'active', subscriptionStatus: 'trial', renewsAt: renews.toISOString(),
    });
    const branchId = uid('br');
    db.insert('branches', { id: branchId, businessId: id, name: 'Main Branch', code: `${bizData.name.slice(0, 2).toUpperCase()}-01`, address: bizData.address?.city || '', phone: bizData.phone, manager: owner.name, isMain: true, status: 'active' });
    db.insert('users', { businessId: id, branchId: null, name: owner.name, email: owner.email, password: owner.password, role: 'business_owner', phone: owner.phone || bizData.phone, status: 'active', permissions: null, avatar: '', joinedAt: new Date().toISOString() }, 'usr');
    db.insert('settings', defaultSettings(biz));
    ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Miscellaneous'].forEach((n) => db.insert('expenseCategories', { businessId: id, name: n }, 'exc'));
    return biz;
  },

  async update(id, data) {
    await delay(400);
    const { owner, ...rest } = data;
    return db.update('businesses', id, rest);
  },

  async setStatus(id, status) {
    await delay(300);
    return db.update('businesses', id, { status });
  },

  async remove(id) {
    await delay(400);
    ['branches', 'users', 'products', 'categories', 'brands', 'customers', 'suppliers', 'sales', 'purchases', 'expenses', 'batches', 'serials', 'movements', 'settings'].forEach((c) =>
      db.removeWhere(c, (r) => r.businessId === id),
    );
    db.remove('businesses', id);
    return { id };
  },

  async getPlatformStats() {
    await delay();
    const businesses = db.all('businesses');
    const plans = db.all('plans');
    const active = businesses.filter((b) => b.status === 'active');
    const mrr = active.reduce((a, b) => a + (plans.find((p) => p.id === b.planId)?.price || 0) * (b.subscriptionStatus === 'trial' ? 0 : 1), 0);
    return {
      totalBusinesses: businesses.length,
      activeBusinesses: active.length,
      inactiveBusinesses: businesses.length - active.length,
      totalUsers: db.all('users').filter((u) => u.role !== 'super_admin').length,
      totalBranches: db.all('branches').length,
      mrr,
      byType: ['electronics', 'grocery', 'appliances', 'general'].map((t) => ({ type: t, count: businesses.filter((b) => b.type === t).length })),
      byPlan: plans.map((p) => ({ planId: p.id, name: p.name, count: businesses.filter((b) => b.planId === p.id).length, revenue: active.filter((b) => b.planId === p.id && b.subscriptionStatus !== 'trial').length * p.price })),
      recent: [...businesses].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5),
    };
  },

  /** Super-admin branch management for a given business */
  async saveBranch(businessId, data) {
    await delay(350);
    const clash = db.where('branches', (b) => b.businessId === businessId && b.id !== data.id && b.code.toLowerCase() === String(data.code).toLowerCase());
    if (clash.length) throw new AppError('Branch code already used in this business', { status: 422, fieldErrors: { code: 'Must be unique' } });
    if (data.id) return db.update('branches', data.id, data);
    return db.insert('branches', { ...data, businessId, isMain: !db.where('branches', (b) => b.businessId === businessId).length }, 'br');
  },
  async removeBranch(branchId) {
    await delay(300);
    const br = db.findOrFail('branches', branchId, 'Branch');
    if (br.isMain) throw new AppError('The main branch cannot be deleted', { status: 422 });
    if (db.where('products', (p) => Number(p.stock?.[branchId] || 0) > 0).length) throw new AppError('Branch still holds stock', { status: 422 });
    db.remove('branches', branchId);
    return { id: branchId };
  },

  /** Business-side: current tenant's own profile */
  async getCurrent() {
    await delay();
    return db.findOrFail('businesses', getBusinessId(), 'Business');
  },
  async updateCurrent(data) {
    await delay(400);
    return db.update('businesses', getBusinessId(), data);
  },
};

export const businessService = API_CONFIG.useMock ? mock : realBusinessService;

const planMock = createMockCrud('plans', { scoped: false, prefix: 'plan', label: 'Plan', unique: ['name'] });
export const planService = API_CONFIG.useMock ? planMock : realPlanService;

const systemMock = {
  async getSettings() {
    await delay();
    return db.all('systemSettings')[0];
  },
  async updateSettings(data) {
    await delay(400);
    return db.update('systemSettings', 'system', data);
  },
  async resetDemoData() {
    await delay(300);
    reset();
    return true;
  },
};
export const systemService = API_CONFIG.useMock ? systemMock : realSystemService;

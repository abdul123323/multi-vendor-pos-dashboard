import { API_CONFIG } from '@/api/config';
import { AppError } from '@/api/errorHandler';
import { realEmployeeService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId, getSession } from './session';
import { sanitizeUser } from './authService';

const scoped = (u) => u.businessId === getBusinessId() && u.role !== 'super_admin';

const mock = {
  async list() {
    await delay();
    return db.where('users', scoped).map(sanitizeUser);
  },
  async get(id) {
    await delay();
    const u = db.findOrFail('users', id, 'Employee');
    if (!scoped(u)) throw new AppError('Employee not found', { status: 404 });
    const sales = db.where('sales', (s) => s.cashierId === id);
    return { ...sanitizeUser(u), stats: { salesCount: sales.length, salesTotal: sales.reduce((a, s) => a + s.total, 0) } };
  },
  async create(data) {
    await delay(400);
    if (db.where('users', (u) => u.email.toLowerCase() === data.email.toLowerCase()).length) {
      throw new AppError('Email already in use', { status: 422, fieldErrors: { email: 'Email already in use' } });
    }
    return sanitizeUser(db.insert('users', { permissions: null, avatar: '', status: 'active', joinedAt: new Date().toISOString(), ...data, businessId: getBusinessId() }, 'usr'));
  },
  async update(id, data) {
    await delay(400);
    if (data.email && db.where('users', (u) => u.id !== id && u.email.toLowerCase() === data.email.toLowerCase()).length) {
      throw new AppError('Email already in use', { status: 422, fieldErrors: { email: 'Email already in use' } });
    }
    const { password, ...rest } = data;
    if (id === getSession().user?.id && rest.status === 'inactive') throw new AppError('You cannot deactivate your own account', { status: 422 });
    return sanitizeUser(db.update('users', id, password ? { ...rest, password } : rest));
  },
  async remove(id) {
    await delay(300);
    if (id === getSession().user?.id) throw new AppError('You cannot delete your own account', { status: 422 });
    const u = db.find('users', id);
    if (u?.role === 'business_owner' && db.where('users', (x) => scoped(x) && x.role === 'business_owner').length <= 1) {
      throw new AppError('A business must keep at least one owner', { status: 422 });
    }
    db.remove('users', id);
    return { id };
  },
  async updatePermissions(id, permissions) {
    await delay(300);
    return sanitizeUser(db.update('users', id, { permissions }));
  },
};

export const employeeService = API_CONFIG.useMock ? mock : realEmployeeService;

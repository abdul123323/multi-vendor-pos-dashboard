import { Business, Branch, User, Settings, ExpenseCategory, SystemSettings, defaultSettings } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { genId } from '../utils/helpers.js';
import { hashPassword } from '../utils/password.js';
import { runUnit } from '../utils/unitOfWork.js';

export const DEFAULT_EXPENSE_CATEGORIES = ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Transport & Delivery', 'Office Supplies', 'Miscellaneous'];

/**
 * Registers a business together with its main branch, owner account, default
 * settings and expense categories — one unit of work.
 */
export async function registerBusiness({ owner, ...data }) {
  const email = String(owner.email).trim().toLowerCase();
  if (await User.exists({ email })) throw new AppError('A user with the owner email already exists', 422, { code: 'DUPLICATE', fieldErrors: { 'owner.email': 'Already in use' } });
  const sys = await SystemSettings.findById('system').lean();
  const renews = new Date(Date.now() + (sys?.trialDays || 30) * 86400000);
  const passwordHash = await hashPassword(owner.password);

  return runUnit(async (uow) => {
    const bizId = genId('biz');
    const [biz] = await Business.create([{ _id: bizId, ...data, ownerName: owner.name, status: 'active', subscriptionStatus: 'trial', planId: data.planId || sys?.defaultPlanId, renewsAt: renews }], uow.opts);
    uow.onRollback(() => Business.deleteOne({ _id: bizId }));
    const branchId = genId('br');
    await Branch.create([{ _id: branchId, businessId: bizId, name: 'Main Branch', code: `${data.name.replace(/[^A-Za-z]/g, '').slice(0, 2).toUpperCase() || 'MB'}-01`, address: data.address?.city || '', phone: data.phone || '', manager: owner.name, isMain: true, status: 'active' }], uow.opts);
    uow.onRollback(() => Branch.deleteOne({ _id: branchId }));
    const userId = genId('usr');
    await User.create([{ _id: userId, businessId: bizId, branchId: null, name: owner.name, email, password: passwordHash, role: 'business_owner', phone: owner.phone || data.phone || '', status: 'active' }], uow.opts);
    uow.onRollback(() => User.deleteOne({ _id: userId }));
    await Settings.create([defaultSettings(biz)], uow.opts);
    uow.onRollback(() => Settings.deleteOne({ _id: bizId }));
    await ExpenseCategory.create(DEFAULT_EXPENSE_CATEGORIES.map((name) => ({ businessId: bizId, name })), uow.opts);
    uow.onRollback(() => ExpenseCategory.deleteMany({ businessId: bizId }));
    return biz;
  });
}

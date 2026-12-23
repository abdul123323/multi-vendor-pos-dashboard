import { User, Business, Branch, Plan, Sale, Product, Customer, Supplier, SystemSettings, Settings, Batch, Purchase, Category, Brand, Expense, ExpenseCategory, Serial, Movement, Transfer, Return, CustomerPayment, SupplierPayment } from '../models/index.js';
import { AppError, notFound, unprocessable } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { pick, round2 } from '../utils/helpers.js';
import { hashPassword } from '../utils/password.js';
import { registerBusiness } from '../services/businessService.js';
import { ALL_PERMISSIONS, BUSINESS_ROLES, ROLES } from '../utils/permissions.js';
import { differenceInCalendarDays, parseISO } from 'date-fns';

const biz = (req) => ({ businessId: req.tenantId });
const clean = (u) => { const o = u.toJSON ? u.toJSON() : { ...u }; delete o.password; return o; };

// ---------------- Employees (business-scoped users) ----------------
export const employees = {
  list: asyncHandler(async (req, res) => ok(res, (await User.find({ ...biz(req), role: { $ne: ROLES.SUPER_ADMIN } }).sort('-createdAt').limit(1000)).map(clean))),
  get: asyncHandler(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, ...biz(req), role: { $ne: ROLES.SUPER_ADMIN } });
    if (!u) throw notFound('Employee');
    const [agg] = await Sale.aggregate([{ $match: { businessId: req.tenantId, cashierId: u._id } }, { $group: { _id: null, count: { $sum: 1 }, total: { $sum: '$total' } } }]);
    ok(res, { ...clean(u), stats: { salesCount: agg?.count || 0, salesTotal: round2(agg?.total || 0) } });
  }),
  create: asyncHandler(async (req, res) => {
    const { name, email, password, role, phone = '', branchId = null, status = 'active', permissions = null } = req.body;
    if (!BUSINESS_ROLES.includes(role)) throw unprocessable('Invalid role', { role: 'Invalid role' });
    // only owners may create other owners
    if (role === ROLES.OWNER && req.user.role !== ROLES.OWNER) throw new AppError('Only a business owner can create another owner', 403, { code: 'FORBIDDEN' });
    const em = String(email).trim().toLowerCase();
    if (await User.exists({ email: em })) throw unprocessable('Email already in use', { email: 'Email already in use' });
    if (branchId && !(await Branch.exists({ _id: branchId, ...biz(req) }))) throw unprocessable('Branch not found', { branchId: 'Unknown branch' });
    const plan = await planLimit(req.tenantId, 'maxUsers', () => User.countDocuments({ ...biz(req) }));
    if (plan) throw unprocessable(plan);
    const doc = await User.create({
      businessId: req.tenantId, branchId: branchId || null, name, email: em, password: await hashPassword(password), role, phone, status,
      permissions: Array.isArray(permissions) ? permissions.filter((p) => ALL_PERMISSIONS.includes(p)) : null,
    });
    created(res, clean(doc));
  }),
  update: asyncHandler(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, ...biz(req), role: { $ne: ROLES.SUPER_ADMIN } });
    if (!u) throw notFound('Employee');
    const data = pick(req.body, ['name', 'email', 'phone', 'role', 'branchId', 'status']);
    if (data.email) {
      data.email = String(data.email).trim().toLowerCase();
      if (await User.exists({ _id: { $ne: u._id }, email: data.email })) throw unprocessable('Email already in use', { email: 'Email already in use' });
    }
    if (data.role !== undefined && !BUSINESS_ROLES.includes(data.role)) throw unprocessable('Invalid role', { role: 'Invalid role' });
    if (data.branchId && !(await Branch.exists({ _id: data.branchId, ...biz(req) }))) throw unprocessable('Branch not found', { branchId: 'Unknown branch' });
    const isSelf = u._id === req.user._id;
    if (isSelf && data.status === 'inactive') throw unprocessable('You cannot deactivate your own account');
    if (isSelf && data.role && data.role !== u.role) throw unprocessable('You cannot change your own role');
    if ((u.role === ROLES.OWNER || data.role === ROLES.OWNER) && req.user.role !== ROLES.OWNER) throw new AppError('Only a business owner can manage owners', 403, { code: 'FORBIDDEN' });
    if (u.role === ROLES.OWNER && (data.role && data.role !== ROLES.OWNER || data.status === 'inactive') && (await User.countDocuments({ ...biz(req), role: ROLES.OWNER, status: 'active' })) <= 1) throw unprocessable('A business must keep at least one active owner');
    u.set(data);
    if (req.body.password) { u.password = await hashPassword(req.body.password); u.passwordChangedAt = new Date(); }
    await u.save();
    ok(res, clean(u));
  }),
  remove: asyncHandler(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, ...biz(req), role: { $ne: ROLES.SUPER_ADMIN } });
    if (!u) throw notFound('Employee');
    if (u._id === req.user._id) throw unprocessable('You cannot delete your own account');
    if (u.role === ROLES.OWNER) {
      if (req.user.role !== ROLES.OWNER) throw new AppError('Only a business owner can remove owners', 403, { code: 'FORBIDDEN' });
      if ((await User.countDocuments({ ...biz(req), role: ROLES.OWNER })) <= 1) throw unprocessable('A business must keep at least one owner');
    }
    await u.deleteOne();
    ok(res, { id: u._id });
  }),
  updatePermissions: asyncHandler(async (req, res) => {
    const u = await User.findOne({ _id: req.params.id, ...biz(req), role: { $ne: ROLES.SUPER_ADMIN } });
    if (!u) throw notFound('Employee');
    if (u.role === ROLES.OWNER) throw unprocessable('Owner permissions cannot be restricted');
    const p = req.body.permissions;
    if (p !== null && !Array.isArray(p)) throw unprocessable('permissions must be an array or null (role default)');
    u.permissions = p === null ? null : p.filter((x) => ALL_PERMISSIONS.includes(x));
    await u.save();
    ok(res, clean(u));
  }),
};

async function planLimit(businessId, key, countFn) {
  const b = await Business.findById(businessId, 'planId').lean();
  const plan = b?.planId ? await Plan.findById(b.planId).lean() : null;
  if (!plan || !plan[key]) return null;
  return (await countFn()) >= plan[key] ? `Your plan allows a maximum of ${plan[key]} ${key.replace('max', '').toLowerCase()}. Upgrade to add more.` : null;
}

// ---------------- Current business profile ----------------
const PROFILE_FIELDS = ['name', 'ownerName', 'email', 'phone', 'website', 'logo', 'taxNumber', 'taxName', 'taxRate', 'currency', 'address'];
export const currentBusiness = {
  get: asyncHandler(async (req, res) => { const b = await Business.findById(req.tenantId); if (!b) throw notFound('Business'); ok(res, b.toJSON()); }),
  update: asyncHandler(async (req, res) => {
    const b = await Business.findById(req.tenantId);
    if (!b) throw notFound('Business');
    b.set(pick(req.body, PROFILE_FIELDS)); // type/status/plan are platform-controlled
    await b.save();
    ok(res, b.toJSON());
  }),
};

// ---------------- Super-admin business management ----------------
const ADMIN_FIELDS = [...PROFILE_FIELDS, 'type', 'planId', 'subscriptionStatus', 'renewsAt'];
export const businesses = {
  list: asyncHandler(async (_req, res) => {
    const [list, br, us, pr] = await Promise.all([
      Business.find().sort('-createdAt').lean(),
      Branch.aggregate([{ $group: { _id: '$businessId', n: { $sum: 1 } } }]),
      User.aggregate([{ $group: { _id: '$businessId', n: { $sum: 1 } } }]),
      Product.aggregate([{ $group: { _id: '$businessId', n: { $sum: 1 } } }]),
    ]);
    const m = (a) => Object.fromEntries(a.map((x) => [x._id, x.n]));
    const [B, U, P] = [m(br), m(us), m(pr)];
    ok(res, list.map(({ _id, __v, ...b }) => ({ id: _id, ...b, branchCount: B[_id] || 0, userCount: U[_id] || 0, productCount: P[_id] || 0 })));
  }),
  get: asyncHandler(async (req, res) => {
    const id = req.params.id;
    const b = await Business.findById(id);
    if (!b) throw notFound('Business');
    const [branches, users, products, customers, [rev]] = await Promise.all([
      Branch.find({ businessId: id }), User.find({ businessId: id }), Product.countDocuments({ businessId: id }), Customer.countDocuments({ businessId: id }),
      Sale.aggregate([{ $match: { businessId: id } }, { $group: { _id: null, sales: { $sum: 1 }, revenue: { $sum: '$total' } } }]),
    ]);
    ok(res, { ...b.toJSON(), branches: branches.map((x) => x.toJSON()), users: users.map(clean), stats: { products, customers, sales: rev?.sales || 0, revenue: round2(rev?.revenue || 0) } });
  }),
  create: asyncHandler(async (req, res) => {
    const { owner, ...rest } = req.body;
    if (!owner?.email || !owner?.password || !owner?.name) throw unprocessable('Owner name, email and password are required');
    created(res, (await registerBusiness({ owner, ...pick(rest, ADMIN_FIELDS) })).toJSON());
  }),
  update: asyncHandler(async (req, res) => {
    const b = await Business.findById(req.params.id);
    if (!b) throw notFound('Business');
    b.set(pick(req.body, ADMIN_FIELDS));
    await b.save();
    ok(res, b.toJSON());
  }),
  setStatus: asyncHandler(async (req, res) => {
    if (!['active', 'inactive'].includes(req.body.status)) throw unprocessable('Status must be active or inactive');
    const b = await Business.findByIdAndUpdate(req.params.id, { $set: { status: req.body.status } }, { new: true });
    if (!b) throw notFound('Business');
    ok(res, b.toJSON());
  }),
  remove: asyncHandler(async (req, res) => {
    const id = req.params.id;
    if (!(await Business.exists({ _id: id }))) throw notFound('Business');
    const del = (M) => M.deleteMany({ businessId: id });
    await Promise.all([Branch, User, Product, Category, Brand, Customer, Supplier, Sale, Return, Purchase, Expense, ExpenseCategory, Batch, Serial, Movement, Transfer, CustomerPayment, SupplierPayment].map(del));
    await Settings.deleteOne({ _id: id });
    await Business.deleteOne({ _id: id });
    ok(res, { id });
  }),
  stats: asyncHandler(async (_req, res) => {
    const [all, plans, users, totalBranches] = await Promise.all([Business.find().sort('-createdAt').lean(), Plan.find().lean(), User.countDocuments({ role: { $ne: ROLES.SUPER_ADMIN } }), Branch.countDocuments()]);
    const active = all.filter((b) => b.status === 'active');
    const price = (id) => plans.find((p) => p._id === id)?.price || 0;
    const paying = (b) => b.subscriptionStatus !== 'trial';
    ok(res, {
      totalBusinesses: all.length, activeBusinesses: active.length, inactiveBusinesses: all.length - active.length, totalUsers: users, totalBranches,
      mrr: round2(active.filter(paying).reduce((a, b) => a + price(b.planId), 0)),
      byType: ['electronics', 'grocery', 'appliances', 'general'].map((t) => ({ type: t, count: all.filter((b) => b.type === t).length })),
      byPlan: plans.map((p) => ({ planId: p._id, name: p.name, count: all.filter((b) => b.planId === p._id).length, revenue: round2(active.filter((b) => b.planId === p._id && paying(b)).length * p.price) })),
      recent: all.slice(0, 5).map(({ _id, __v, ...b }) => ({ id: _id, ...b })),
    });
  }),
  saveBranch: asyncHandler(async (req, res) => {
    const businessId = req.params.id;
    if (!(await Business.exists({ _id: businessId }))) throw notFound('Business');
    const data = pick(req.body, ['name', 'code', 'address', 'phone', 'manager', 'status']);
    const code = data.code ? String(data.code).toUpperCase() : null;
    const id = req.body.id;
    if (code && (await Branch.exists({ businessId, _id: { $ne: id || null }, code }))) throw unprocessable('Branch code already used in this business', { code: 'Must be unique' });
    if (id) {
      const br = await Branch.findOne({ _id: id, businessId });
      if (!br) throw notFound('Branch');
      br.set(data); await br.save();
      return ok(res, br.toJSON());
    }
    const maxBranches = await planLimit(businessId, 'maxBranches', () => Branch.countDocuments({ businessId }));
    if (maxBranches) throw unprocessable(maxBranches);
    const isMain = !(await Branch.exists({ businessId }));
    created(res, (await Branch.create({ ...data, businessId, isMain })).toJSON());
  }),
  removeBranch: asyncHandler(async (req, res) => {
    const br = await Branch.findOne(req.params.id ? { _id: req.params.branchId, businessId: req.params.id } : { _id: req.params.branchId });
    if (!br) throw notFound('Branch');
    if (br.isMain) throw unprocessable('The main branch cannot be deleted');
    if (await Product.exists({ businessId: br.businessId, [`stock.${br._id}`]: { $gt: 0 } })) throw unprocessable('Branch still holds stock');
    await br.deleteOne();
    ok(res, { id: br._id });
  }),
};

// ---------------- System settings ----------------
const SYSTEM_FIELDS = ['platformName', 'supportEmail', 'defaultCurrency', 'defaultPlanId', 'trialDays', 'allowSelfRegistration', 'maintenanceMode', 'passwordMinLength', 'sessionTimeoutMinutes', 'twoFactorRequired'];
export const system = {
  get: asyncHandler(async (_req, res) => ok(res, (await SystemSettings.findByIdAndUpdate('system', { $setOnInsert: { _id: 'system' } }, { upsert: true, new: true })).toJSON())),
  update: asyncHandler(async (req, res) => ok(res, (await SystemSettings.findByIdAndUpdate('system', { $set: pick(req.body, SYSTEM_FIELDS) }, { upsert: true, new: true, runValidators: true })).toJSON())),
};

// ---------------- Notifications (derived from live data) ----------------
export const notifications = asyncHandler(async (req, res) => {
  const user = req.user;
  if (user.role === ROLES.SUPER_ADMIN) {
    const [inactive, trials] = await Promise.all([Business.find({ status: 'inactive' }).lean(), Business.find({ subscriptionStatus: 'trial' }).lean()]);
    return ok(res, [
      ...inactive.map((b) => ({ id: `inactive_${b._id}`, type: 'warning', title: 'Inactive business', message: `${b.name} is deactivated`, link: `/admin/businesses/${b._id}`, createdAt: b.createdAt })),
      ...trials.map((b) => ({ id: `trial_${b._id}`, type: 'info', title: 'Trial ending', message: `${b.name} trial renews ${b.renewsAt ? new Date(b.renewsAt).toISOString().slice(0, 10) : 'soon'}`, link: `/admin/businesses/${b._id}`, createdAt: b.createdAt })),
    ]);
  }
  const bid = req.tenantId;
  const settings = await Settings.findById(bid).lean();
  const warnDays = settings?.notifications?.expiryWarningDays ?? 7;
  const out = [];
  const products = await Product.find({ businessId: bid, status: 'active' }).lean();
  if (settings?.notifications?.lowStock !== false) {
    products.forEach((p) => {
      const qty = Object.values(p.stock || {}).reduce((a, q) => a + Number(q || 0), 0);
      if (qty <= p.minStock) out.push({ id: `low_${p._id}_${qty}`, type: qty <= 0 ? 'danger' : 'warning', title: qty <= 0 ? 'Out of stock' : 'Low stock', message: `${p.name} — ${round2(qty)} ${p.unit} left (min ${p.minStock})`, link: `/app/products/${p._id}`, createdAt: p.updatedAt });
    });
  }
  if (settings?.notifications?.expiryAlerts !== false) {
    const batches = await Batch.find({ businessId: bid, qty: { $gt: 0 }, expiryDate: { $ne: null } }).lean();
    batches.forEach((b) => {
      const days = differenceInCalendarDays(parseISO(b.expiryDate), new Date());
      if (days <= warnDays) {
        const p = products.find((x) => x._id === b.productId);
        out.push({ id: `exp_${b._id}`, type: days < 0 ? 'danger' : 'warning', title: days < 0 ? 'Batch expired' : 'Expiring soon', message: `${p?.name || 'Product'} batch ${b.batchNo} ${days < 0 ? `expired ${-days}d ago` : `expires in ${days}d`}`, link: '/app/inventory?tab=batches', createdAt: b.expiryDate });
      }
    });
  }
  (await Purchase.find({ businessId: bid, status: 'ordered' }).lean()).forEach((p) => out.push({ id: `po_${p._id}`, type: 'info', title: 'Purchase awaiting receipt', message: `${p.poNumber} from ${p.supplierName}`, link: `/app/purchases/${p._id}`, createdAt: p.createdAt }));
  ok(res, out.slice(0, 50));
});

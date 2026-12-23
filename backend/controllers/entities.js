import { Branch, Category, Brand, Customer, Supplier, Expense, ExpenseCategory, Product, Purchase, Plan, Business, User } from '../models/index.js';
import { AppError, unprocessable } from '../utils/AppError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ok, created } from '../utils/respond.js';
import { crud } from './crudFactory.js';
import { pick } from '../utils/helpers.js';
import { runList } from '../utils/query.js';

/** Ensure a referenced id belongs to the caller's business (prevents cross-tenant references) */
export async function assertOwned(Model, id, businessId, label) {
  if (!id) return null;
  const doc = await Model.findOne({ _id: id, businessId });
  if (!doc) throw unprocessable(`${label} not found`, { [`${label.toLowerCase()}Id`]: `Unknown ${label.toLowerCase()}` });
  return doc;
}

export const branches = crud(Branch, {
  label: 'Branch', fields: ['name', 'code', 'address', 'phone', 'manager', 'status'], searchFields: ['name', 'code', 'address'], unique: ['code'], defaultSort: '-isMain name',
  beforeCreate: async (data, req) => { data.isMain = !(await Branch.exists({ businessId: req.tenantId })); },
  beforeRemove: async (doc) => {
    if (doc.isMain) throw unprocessable('The main branch cannot be deleted');
    if (await Product.exists({ businessId: doc.businessId, [`stock.${doc._id}`]: { $gt: 0 } })) throw unprocessable('Transfer or clear stock from this branch before deleting it');
  },
});

export const categories = crud(Category, {
  label: 'Category', fields: ['name', 'description', 'parentId', 'status'], searchFields: ['name', 'description'], defaultSort: 'name',
  beforeCreate: async (d, req) => { if (d.parentId) await assertOwned(Category, d.parentId, req.tenantId, 'Category'); },
  beforeUpdate: async (doc, d, req) => {
    if (d.parentId) {
      if (d.parentId === doc._id) throw unprocessable('A category cannot be its own parent');
      await assertOwned(Category, d.parentId, req.tenantId, 'Category');
    }
  },
  beforeRemove: async (doc) => {
    if (await Category.exists({ businessId: doc.businessId, parentId: doc._id })) throw unprocessable('Delete its subcategories first');
    if (await Product.exists({ businessId: doc.businessId, $or: [{ categoryId: doc._id }, { subcategoryId: doc._id }] })) throw unprocessable('This category is used by products and cannot be deleted');
  },
});

export const brands = crud(Brand, {
  label: 'Brand', fields: ['name', 'description', 'status'], searchFields: ['name', 'description'], unique: ['name'], defaultSort: 'name',
  beforeRemove: async (doc) => { if (await Product.exists({ businessId: doc.businessId, brandId: doc._id })) throw unprocessable('This brand is used by products and cannot be deleted'); },
});

export const customers = crud(Customer, {
  label: 'Customer', fields: ['name', 'phone', 'email', 'address', 'notes', 'status'], createExtra: ['balance'], searchFields: ['name', 'phone', 'email'], unique: ['phone'], defaultSort: 'name',
  beforeRemove: async (doc) => { if (Math.abs(doc.balance || 0) > 0.001) throw unprocessable('Settle the outstanding balance before deleting this customer'); },
});

export const suppliers = crud(Supplier, {
  label: 'Supplier', fields: ['name', 'contactPerson', 'phone', 'email', 'address', 'taxNumber', 'paymentTerms', 'notes', 'status'], createExtra: ['balance'], searchFields: ['name', 'contactPerson', 'phone', 'email'], unique: ['name'], defaultSort: 'name',
  beforeRemove: async (doc) => {
    if (await Purchase.exists({ businessId: doc.businessId, supplierId: doc._id, status: { $nin: ['draft', 'cancelled'] } })) throw unprocessable('Supplier has purchase history and cannot be deleted. Mark it inactive instead.');
  },
});

const expenseRefs = async (d, req) => {
  if (d.categoryId) await assertOwned(ExpenseCategory, d.categoryId, req.tenantId, 'Expense category');
  if (d.branchId) await assertOwned(Branch, d.branchId, req.tenantId, 'Branch');
};
export const expenses = crud(Expense, {
  label: 'Expense', fields: ['branchId', 'categoryId', 'title', 'amount', 'date', 'paymentMethod', 'reference', 'note'], searchFields: ['title', 'reference', 'note'], filters: ['branchId', 'categoryId'], defaultSort: '-date',
  beforeCreate: expenseRefs,
  beforeUpdate: (_doc, d, req) => expenseRefs(d, req),
});

export const expenseCategories = crud(ExpenseCategory, {
  label: 'Expense category', fields: ['name'], unique: ['name'], defaultSort: 'name',
  beforeRemove: async (doc) => { if (await Expense.exists({ businessId: doc.businessId, categoryId: doc._id })) throw unprocessable('Category has expenses and cannot be deleted'); },
});

// ---- Plans (platform-level, not tenant scoped) ----
const PLAN_FIELDS = ['name', 'price', 'interval', 'maxBranches', 'maxUsers', 'maxProducts', 'status', 'features'];
export const plans = {
  list: asyncHandler(async (req, res) => { const { data, meta } = await runList(Plan, {}, req, { searchFields: ['name'], defaultSort: 'price' }); ok(res, data, 200, meta); }),
  get: asyncHandler(async (req, res) => { const p = await Plan.findById(req.params.id); if (!p) throw new AppError('Plan not found', 404); ok(res, p.toJSON()); }),
  create: asyncHandler(async (req, res) => created(res, (await Plan.create(pick(req.body, PLAN_FIELDS))).toJSON())),
  update: asyncHandler(async (req, res) => {
    const p = await Plan.findById(req.params.id);
    if (!p) throw new AppError('Plan not found', 404);
    p.set(pick(req.body, PLAN_FIELDS));
    await p.save();
    ok(res, p.toJSON());
  }),
  remove: asyncHandler(async (req, res) => {
    if (await Business.exists({ planId: req.params.id })) throw unprocessable('Plan is assigned to businesses and cannot be deleted');
    await Plan.deleteOne({ _id: req.params.id });
    ok(res, { id: req.params.id });
  }),
};
export { User };

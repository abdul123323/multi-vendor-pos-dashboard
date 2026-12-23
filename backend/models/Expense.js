import { defineModel, tenant } from './_base.js';

export const ExpenseCategory = defineModel('ExpenseCategory', 'exc', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
}, { indexes: [[{ businessId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }]] });

export const Expense = defineModel('Expense', 'exp', {
  businessId: tenant,
  branchId: { type: String, default: '', index: true },
  categoryId: { type: String, required: true, index: true },
  title: { type: String, required: true, trim: true },
  amount: { type: Number, required: true, min: 0 },
  date: { type: String, required: true }, // ISO date / datetime string, compared lexicographically
  paymentMethod: { type: String, enum: ['cash', 'card', 'bank'], default: 'cash' },
  reference: { type: String, default: '' },
  note: { type: String, default: '' },
}, { indexes: [[{ businessId: 1, date: -1 }]] });

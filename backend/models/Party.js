import { defineModel, tenant } from './_base.js';

export const Customer = defineModel('Customer', 'cus', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  phone: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  address: { type: String, default: '' },
  balance: { type: Number, default: 0 },
  totalSpent: { type: Number, default: 0 },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { indexes: [[{ businessId: 1, phone: 1 }], [{ businessId: 1, name: 1 }]] });

export const Supplier = defineModel('Supplier', 'sup', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  contactPerson: { type: String, default: '' },
  phone: { type: String, trim: true, default: '' },
  email: { type: String, trim: true, lowercase: true, default: '' },
  address: { type: String, default: '' },
  taxNumber: { type: String, default: '' },
  balance: { type: Number, default: 0 },
  paymentTerms: { type: String, default: 'Net 30' },
  notes: { type: String, default: '' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { indexes: [[{ businessId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }]] });

const payment = {
  businessId: tenant,
  amount: { type: Number, required: true, min: 0.01 },
  method: { type: String, enum: ['cash', 'card', 'bank'], default: 'cash' },
  note: { type: String, default: '' },
};
export const CustomerPayment = defineModel('CustomerPayment', 'cpay', { ...payment, customerId: { type: String, required: true, index: true } });
export const SupplierPayment = defineModel('SupplierPayment', 'spay', { ...payment, supplierId: { type: String, required: true, index: true } });

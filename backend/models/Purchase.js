import mongoose from 'mongoose';
import { defineModel, tenant, Mixed } from './_base.js';

/** Atomic per-business sequences (purchase order numbers, ...) */
const counterSchema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);
export const Purchase = defineModel('Purchase', 'pur', {
  businessId: tenant,
  branchId: { type: String, required: true, index: true },
  poNumber: { type: String, required: true },
  supplierId: { type: String, required: true, index: true },
  supplierName: String,
  items: { type: [Mixed], default: [] }, // { productId, name, sku, unit, qty, cost, receivedQty }
  subtotal: Number, tax: Number, shipping: { type: Number, default: 0 }, total: Number, taxRate: { type: Number, default: 0 },
  paidAmount: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['paid', 'partial', 'unpaid'], default: 'unpaid' },
  status: { type: String, enum: ['draft', 'ordered', 'partial', 'received', 'cancelled'], default: 'ordered' },
  expectedDate: { type: String, default: null },
  note: { type: String, default: '' },
  createdBy: String,
  receivedAt: { type: Date, default: null },
  payments: { type: [Mixed], default: [] },
}, { indexes: [[{ businessId: 1, poNumber: 1 }, { unique: true }], [{ businessId: 1, createdAt: -1 }]] });

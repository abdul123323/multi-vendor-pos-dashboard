import { defineModel, tenant, Mixed } from './_base.js';

export const Batch = defineModel('Batch', 'bat', {
  businessId: tenant,
  productId: { type: String, required: true },
  branchId: { type: String, required: true },
  batchNo: { type: String, required: true },
  expiryDate: { type: String, default: null },
  manufactureDate: { type: String, default: null },
  receivedAt: { type: Date, default: Date.now },
  qty: { type: Number, required: true, min: 0 },
  initialQty: { type: Number, default: 0 },
  costPrice: { type: Number, default: null },
  writtenOff: { type: Boolean, default: false },
}, { indexes: [[{ businessId: 1, productId: 1, branchId: 1, batchNo: 1 }, { unique: true }], [{ businessId: 1, expiryDate: 1 }]] });

export const Serial = defineModel('Serial', 'ser', {
  businessId: tenant,
  productId: { type: String, required: true, index: true },
  branchId: { type: String, required: true },
  serial: { type: String, required: true, trim: true },
  imei: { type: String, default: '' },
  status: { type: String, enum: ['in_stock', 'sold', 'defective', 'written_off', 'returned'], default: 'in_stock' },
  warrantyMonths: { type: Number, default: 0 },
  receivedAt: { type: Date, default: Date.now },
  saleId: { type: String, default: null },
  soldAt: { type: Date, default: null },
  warrantyExpiry: { type: Date, default: null },
  customerId: { type: String, default: null },
  purchaseId: { type: String, default: null },
  notes: { type: String, default: '' },
}, { indexes: [[{ businessId: 1, serial: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }], [{ businessId: 1, imei: 1 }]] });

export const Movement = defineModel('Movement', 'mv', {
  businessId: tenant,
  productId: { type: String, required: true, index: true },
  branchId: { type: String, required: true },
  type: { type: String, enum: ['sale', 'return', 'purchase', 'adjustment_in', 'adjustment_out', 'stock_in', 'stock_out', 'transfer_in', 'transfer_out', 'opening'], required: true },
  qty: { type: Number, required: true },
  balanceAfter: { type: Number, default: null },
  reference: { type: String, default: '' },
  note: { type: String, default: '' },
  userName: { type: String, default: 'System' },
}, { indexes: [[{ businessId: 1, createdAt: -1 }]] });

export const Transfer = defineModel('Transfer', 'trf', {
  businessId: tenant,
  reference: { type: String, required: true },
  fromBranchId: { type: String, required: true },
  toBranchId: { type: String, required: true },
  items: { type: [Mixed], default: [] },
  status: { type: String, default: 'completed' },
  note: { type: String, default: '' },
  createdBy: { type: String, default: '' },
});

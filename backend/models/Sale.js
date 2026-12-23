import { defineModel, tenant, Mixed } from './_base.js';

export const Sale = defineModel('Sale', 'sal', {
  businessId: tenant,
  branchId: { type: String, required: true, index: true },
  invoiceNo: { type: String, required: true },
  customerId: { type: String, default: null, index: true },
  customerName: { type: String, default: 'Walk-in Customer' },
  cashierId: { type: String, index: true },
  cashierName: String,
  // lines: { productId, name, sku, unit, qty, price, costPrice, taxRate, discount, variation, serials[], batchAllocations[], returnedQty }
  items: { type: [Mixed], default: [] },
  subtotal: Number, discountTotal: Number,
  discountType: { type: String, default: 'percent' }, discountValue: { type: Number, default: 0 },
  taxTotal: Number, taxBreakdown: { type: [Mixed], default: [] }, total: Number,
  payments: { type: [Mixed], default: [] },
  paymentMethod: { type: String, default: 'cash' },
  amountPaid: Number, change: { type: Number, default: 0 }, amountDue: { type: Number, default: 0 },
  paymentStatus: { type: String, enum: ['paid', 'partial', 'unpaid', 'refunded', 'partially_refunded'], default: 'paid' },
  status: { type: String, enum: ['completed', 'partially_returned', 'returned'], default: 'completed' },
  refundedTotal: { type: Number, default: 0 },
  pricesIncludeTax: { type: Boolean, default: false },
  note: { type: String, default: '' },
  currency: String,
  delivery: { type: Mixed, default: null },
  installation: { type: Mixed, default: null },
}, { indexes: [[{ businessId: 1, invoiceNo: 1 }, { unique: true }], [{ businessId: 1, createdAt: -1 }]] });

export const Return = defineModel('Return', 'ret', {
  businessId: tenant,
  branchId: String,
  saleId: { type: String, required: true, index: true },
  invoiceNo: String,
  returnNo: String,
  customerName: String,
  items: { type: [Mixed], default: [] },
  refundAmount: Number,
  refundMethod: { type: String, default: 'cash' },
  reason: { type: String, default: '' },
  restock: { type: Boolean, default: true },
  processedBy: String,
}, { indexes: [[{ businessId: 1, createdAt: -1 }]] });

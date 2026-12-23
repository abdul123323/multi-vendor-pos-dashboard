import { Schema } from 'mongoose';
import { defineModel, tenant, Mixed } from './_base.js';
import { genId } from '../utils/helpers.js';

const variation = new Schema({
  id: { type: String, default: () => genId('var') },
  name: { type: String, required: true, trim: true },
  sku: { type: String, trim: true, default: '' },
  barcode: { type: String, trim: true, default: '' },
  priceAdjustment: { type: Number, default: 0 },
}, { _id: false });

export const Product = defineModel('Product', 'prd', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  sku: { type: String, required: true, trim: true },
  barcode: { type: String, trim: true, default: '' },
  description: { type: String, default: '' },
  categoryId: { type: String, default: '', index: true },
  subcategoryId: { type: String, default: '' },
  brandId: { type: String, default: '' },
  costPrice: { type: Number, required: true, min: 0 },
  sellingPrice: { type: Number, required: true, min: 0 },
  taxRate: { type: Number, default: null, min: 0, max: 100 },
  unit: { type: String, enum: ['pcs', 'kg', 'g', 'l', 'box', 'pack'], default: 'pcs' },
  isWeighted: { type: Boolean, default: false },
  minStock: { type: Number, default: 5, min: 0 },
  // { [branchId]: quantity } — only changed through the stock service ($inc with guard)
  stock: { type: Mixed, default: () => ({}) },
  images: { type: [String], default: [] },
  status: { type: String, enum: ['active', 'inactive', 'archived'], default: 'active', index: true },
  trackSerial: { type: Boolean, default: false },
  trackImei: { type: Boolean, default: false },
  trackBatch: { type: Boolean, default: false },
  shelfLifeDays: { type: Number, default: null },
  warrantyMonths: { type: Number, default: 0, min: 0 },
  requiresInstallation: { type: Boolean, default: false },
  requiresDelivery: { type: Boolean, default: false },
  variations: { type: [variation], default: [] },
}, {
  indexes: [
    [{ businessId: 1, sku: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }],
    [{ businessId: 1, barcode: 1 }],
    [{ businessId: 1, name: 'text', sku: 'text', barcode: 'text' }],
  ],
});

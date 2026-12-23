import { defineModel, tenant } from './_base.js';
export const Category = defineModel('Category', 'cat', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  parentId: { type: String, default: null, index: true },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { indexes: [[{ businessId: 1, parentId: 1, name: 1 }, { unique: true }]] });

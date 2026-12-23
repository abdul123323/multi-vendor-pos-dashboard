import { defineModel, tenant } from './_base.js';
export const Brand = defineModel('Brand', 'brd', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  description: { type: String, default: '' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { indexes: [[{ businessId: 1, name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } }]] });

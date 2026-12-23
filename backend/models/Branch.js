import { defineModel, tenant } from './_base.js';
export const Branch = defineModel('Branch', 'br', {
  businessId: tenant,
  name: { type: String, required: true, trim: true },
  code: { type: String, required: true, trim: true, uppercase: true },
  address: { type: String, trim: true, default: '' },
  phone: { type: String, trim: true, default: '' },
  manager: { type: String, trim: true, default: '' },
  isMain: { type: Boolean, default: false },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
}, { indexes: [[{ businessId: 1, code: 1 }, { unique: true }]] });

import { defineModel } from './_base.js';
export const Business = defineModel('Business', 'biz', {
  name: { type: String, required: true, trim: true },
  type: { type: String, enum: ['electronics', 'grocery', 'appliances', 'general'], required: true },
  ownerName: { type: String, trim: true },
  email: { type: String, trim: true, lowercase: true },
  phone: { type: String, trim: true },
  website: { type: String, trim: true, default: '' },
  logo: { type: String, default: '' },
  taxNumber: { type: String, trim: true, default: '' },
  taxName: { type: String, trim: true, default: 'Tax' },
  taxRate: { type: Number, default: 0, min: 0, max: 100 },
  currency: { type: String, default: 'USD', uppercase: true, trim: true },
  address: { street: String, city: String, state: String, country: String, zip: String },
  status: { type: String, enum: ['active', 'inactive'], default: 'active', index: true },
  planId: { type: String, ref: 'Plan' },
  subscriptionStatus: { type: String, enum: ['trial', 'active', 'expired', 'cancelled'], default: 'trial' },
  renewsAt: Date,
});

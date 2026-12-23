import { defineModel } from './_base.js';
export const Plan = defineModel('Plan', 'plan', {
  name: { type: String, required: true, trim: true, unique: true },
  price: { type: Number, required: true, min: 0 },
  interval: { type: String, enum: ['month', 'year'], default: 'month' },
  maxBranches: { type: Number, default: 1, min: 1 },
  maxUsers: { type: Number, default: 5, min: 1 },
  maxProducts: { type: Number, default: 500, min: 1 },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  features: [String],
});

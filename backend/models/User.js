import { defineModel } from './_base.js';
export const User = defineModel('User', 'usr', {
  businessId: { type: String, default: null, index: true, ref: 'Business' },
  branchId: { type: String, default: null, ref: 'Branch' },
  name: { type: String, required: true, trim: true },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true },
  password: { type: String, required: true, select: false },
  role: { type: String, enum: ['super_admin', 'business_owner', 'branch_manager', 'inventory_manager', 'cashier', 'accountant'], required: true },
  phone: { type: String, trim: true, default: '' },
  status: { type: String, enum: ['active', 'inactive'], default: 'active' },
  permissions: { type: [String], default: null },
  avatar: { type: String, default: '' },
  joinedAt: { type: Date, default: Date.now },
  lastLoginAt: Date,
  passwordChangedAt: Date,
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },
});

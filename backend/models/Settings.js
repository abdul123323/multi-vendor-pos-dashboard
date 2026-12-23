import mongoose from 'mongoose';
import { Mixed, toJSONTransform } from './_base.js';

/** Per-business settings. _id === businessId (one document per business). */
const settingsSchema = new mongoose.Schema({
  _id: { type: String },
  businessId: { type: String, required: true, unique: true },
  store: { type: Mixed, default: {} },
  tax: { type: Mixed, default: {} },
  invoice: { type: Mixed, default: {} },
  receipt: { type: Mixed, default: {} },
  barcode: { type: Mixed, default: {} },
  notifications: { type: Mixed, default: {} },
}, { timestamps: true, minimize: false, toJSON: { transform: toJSONTransform } });
export const Settings = mongoose.models.Settings || mongoose.model('Settings', settingsSchema);

const systemSchema = new mongoose.Schema({
  _id: { type: String, default: 'system' },
  platformName: { type: String, default: 'RetailPro POS' },
  supportEmail: String, defaultCurrency: { type: String, default: 'USD' }, defaultPlanId: String,
  trialDays: { type: Number, default: 14 }, allowSelfRegistration: { type: Boolean, default: false },
  maintenanceMode: { type: Boolean, default: false }, passwordMinLength: { type: Number, default: 8 },
  sessionTimeoutMinutes: { type: Number, default: 60 }, twoFactorRequired: { type: Boolean, default: false },
}, { timestamps: true, toJSON: { transform: toJSONTransform } });
export const SystemSettings = mongoose.models.SystemSettings || mongoose.model('SystemSettings', systemSchema);

export function defaultSettings(business) {
  const prefix = String(business.name || '').replace(/[^A-Z]/g, '').slice(0, 3) || 'INV';
  return {
    _id: business._id || business.id, businessId: business._id || business.id,
    store: { allowNegativeStock: false, requireCustomer: false, defaultPaymentMethod: 'cash', lowStockThresholdDays: 7, quickCashAmounts: [10, 20, 50, 100] },
    tax: { taxName: business.taxName || 'Tax', defaultRate: business.taxRate ?? 0, pricesIncludeTax: false },
    invoice: { prefix: `${prefix}-`, nextNumber: 1001, footer: 'Thank you for your business!', terms: 'Goods once sold can be returned within 14 days with original receipt.', showDueDate: false },
    receipt: { header: business.name, footer: 'Thank you for shopping with us!', showLogo: true, showTaxBreakdown: true, showCashier: true, showBarcode: true, paperWidth: '80mm' },
    barcode: { format: 'CODE128', width: 2, height: 60, displayValue: true, fontSize: 14, labelWidthMm: 50, labelHeightMm: 30, showName: true, showPrice: true, columns: 3 },
    notifications: { lowStock: true, expiryAlerts: true, expiryWarningDays: 7, dailySummary: false, emailNotifications: true, newSaleSound: false },
  };
}

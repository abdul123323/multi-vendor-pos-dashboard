import mongoose from 'mongoose';

export const genId = (prefix) => `${prefix}_${new mongoose.Types.ObjectId().toHexString()}`;
export const idDefault = (prefix) => () => genId(prefix);
export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
export const round3 = (n) => Math.round((Number(n) + Number.EPSILON) * 1000) / 1000;
export const pick = (obj = {}, keys = []) => Object.fromEntries(keys.filter((k) => obj[k] !== undefined).map((k) => [k, obj[k]]));
export const WEIGHT_UNITS = ['kg', 'g', 'l'];
export const isWeightUnit = (u) => WEIGHT_UNITS.includes(u);
export const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const sumBy = (arr, fn) => round2(arr.reduce((a, x) => a + (Number(fn(x)) || 0), 0));
export const stockOf = (product, branchId) => {
  const stock = product.stock || {};
  return branchId ? Number(stock[branchId] || 0) : Object.values(stock).reduce((a, q) => a + Number(q || 0), 0);
};

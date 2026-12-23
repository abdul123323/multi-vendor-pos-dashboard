import { round2 } from './helpers.js';

/**
 * Authoritative cart calculation (mirrors the frontend utils/pos.js so totals match
 * exactly). items: [{ price, qty, taxRate, unit }], discount: { type, value }
 */
export function calculateCart(items, discount = { type: 'percent', value: 0 }, { pricesIncludeTax = false } = {}) {
  const subtotal = round2(items.reduce((a, i) => a + i.price * i.qty, 0));
  const raw = Number(discount?.value) || 0;
  const discountTotal = round2(Math.min(subtotal, Math.max(0, discount?.type === 'fixed' ? raw : (subtotal * Math.min(raw, 100)) / 100)));
  const ratio = subtotal > 0 ? (subtotal - discountTotal) / subtotal : 1;
  let taxTotal = 0;
  const breakdown = {};
  for (const i of items) {
    const line = i.price * i.qty * ratio;
    const rate = Number(i.taxRate) || 0;
    const tax = pricesIncludeTax ? line - line / (1 + rate / 100) : line * (rate / 100);
    taxTotal += tax;
    breakdown[rate] = (breakdown[rate] || 0) + tax;
  }
  taxTotal = round2(taxTotal);
  const total = round2(pricesIncludeTax ? subtotal - discountTotal : subtotal - discountTotal + taxTotal);
  return {
    subtotal, discountTotal, taxTotal, total,
    taxBreakdown: Object.entries(breakdown).map(([rate, amount]) => ({ rate: Number(rate), amount: round2(amount) })),
  };
}

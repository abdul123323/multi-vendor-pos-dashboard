import { round2 } from './helpers';

/**
 * Pure cart calculation shared by the POS UI, checkout validation and the
 * mock sales service so totals are always consistent.
 *
 * items: [{ price, qty, taxRate }]
 * discount: { type: 'percent' | 'fixed', value }
 */
export function calculateCart(items, discount = { type: 'percent', value: 0 }, { pricesIncludeTax = false } = {}) {
  const subtotal = round2(items.reduce((a, i) => a + i.price * i.qty, 0));
  const raw = Number(discount?.value) || 0;
  const discountTotal = round2(
    Math.min(subtotal, Math.max(0, discount?.type === 'fixed' ? raw : (subtotal * Math.min(raw, 100)) / 100)),
  );
  const ratio = subtotal > 0 ? (subtotal - discountTotal) / subtotal : 1;
  let taxTotal = 0;
  const taxBreakdown = {};
  for (const i of items) {
    const line = i.price * i.qty * ratio;
    const rate = Number(i.taxRate) || 0;
    const tax = pricesIncludeTax ? line - line / (1 + rate / 100) : line * (rate / 100);
    taxTotal += tax;
    taxBreakdown[rate] = (taxBreakdown[rate] || 0) + tax;
  }
  taxTotal = round2(taxTotal);
  const total = round2(pricesIncludeTax ? subtotal - discountTotal : subtotal - discountTotal + taxTotal);
  const itemCount = items.reduce((a, i) => a + (['kg', 'g', 'l'].includes(i.unit) ? 1 : i.qty), 0);
  return {
    subtotal,
    discountTotal,
    taxTotal,
    total,
    itemCount,
    taxBreakdown: Object.entries(taxBreakdown).map(([rate, amount]) => ({ rate: Number(rate), amount: round2(amount) })),
  };
}

/** Available stock for a product at a branch */
export const stockAt = (product, branchId) => Number(product?.stock?.[branchId] ?? 0);

export const totalStock = (product) => Object.values(product?.stock || {}).reduce((a, q) => a + Number(q || 0), 0);

export const isWeightUnit = (unit) => ['kg', 'g', 'l'].includes(unit);

export function stockStatus(product, branchId) {
  const qty = branchId ? stockAt(product, branchId) : totalStock(product);
  if (qty <= 0) return { label: 'Out of stock', tone: 'red', qty };
  if (qty <= (product.minStock || 0)) return { label: 'Low stock', tone: 'amber', qty };
  return { label: 'In stock', tone: 'green', qty };
}

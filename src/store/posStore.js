import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { round2, uid } from '@/utils/helpers';
import { isWeightUnit } from '@/utils/pos';

const lineKey = (productId, variationId) => `${productId}${variationId ? `::${variationId}` : ''}`;

/**
 * POS cart state (Zustand). Stock validation receives the currently
 * available quantity from the caller so the store stays data-source agnostic.
 * Every mutating action returns { ok, error? } for UI feedback.
 */
export const usePosStore = create(
  persist(
    (set, get) => ({
      items: [],
      customer: null,
      discount: { type: 'percent', value: 0 },
      note: '',
      heldCarts: [],

      addProduct: ({ product, qty = 1, variation = null, serial = null, available = Infinity, taxRate = 0 }) => {
        const key = lineKey(product.id, variation?.id);
        const items = [...get().items];
        const idx = items.findIndex((i) => i.key === key);
        const inCartForProduct = items.filter((i) => i.productId === product.id && i.key !== key).reduce((a, i) => a + i.qty, 0);

        if (product.trackSerial) {
          if (!serial) return { ok: false, error: 'Select a serial number for this item' };
          if (items.some((i) => i.serials?.some((s) => s.id === serial.id))) {
            return { ok: false, error: `Serial ${serial.serial} is already in the cart` };
          }
        }
        const currentQty = idx >= 0 ? items[idx].qty : 0;
        const nextQty = round2(currentQty + qty);
        if (nextQty + inCartForProduct > available) {
          return { ok: false, error: `Insufficient stock for ${product.name}. Available: ${available}` };
        }

        if (idx >= 0) {
          const line = { ...items[idx], qty: nextQty };
          if (serial) line.serials = [...(line.serials || []), serial];
          items[idx] = line;
        } else {
          items.push({
            key,
            productId: product.id,
            name: product.name + (variation ? ` — ${variation.name}` : ''),
            sku: variation?.sku || product.sku,
            barcode: product.barcode,
            unit: product.unit,
            price: round2(product.sellingPrice + (variation?.priceAdjustment || 0)),
            costPrice: product.costPrice,
            taxRate,
            qty: round2(qty),
            trackSerial: product.trackSerial,
            serials: serial ? [serial] : [],
            variation: variation?.name || '',
            image: product.images?.[0] || '',
          });
        }
        set({ items });
        return { ok: true };
      },

      setQty: (key, qty, available = Infinity) => {
        const items = get().items;
        const line = items.find((i) => i.key === key);
        if (!line) return { ok: false };
        if (line.trackSerial) return { ok: false, error: 'Serialized items: add or remove individual serial numbers' };
        const q = isWeightUnit(line.unit) ? round2(qty) : Math.floor(qty);
        if (q <= 0) {
          set({ items: items.filter((i) => i.key !== key) });
          return { ok: true };
        }
        const others = items.filter((i) => i.productId === line.productId && i.key !== key).reduce((a, i) => a + i.qty, 0);
        if (q + others > available) return { ok: false, error: `Only ${available} available in this branch` };
        set({ items: items.map((i) => (i.key === key ? { ...i, qty: q } : i)) });
        return { ok: true };
      },

      removeSerial: (key, serialId) => {
        const items = get()
          .items.map((i) => (i.key === key ? { ...i, serials: i.serials.filter((s) => s.id !== serialId), qty: i.qty - 1 } : i))
          .filter((i) => i.qty > 0);
        set({ items });
      },

      removeItem: (key) => set({ items: get().items.filter((i) => i.key !== key) }),
      setCustomer: (customer) => set({ customer }),
      setDiscount: (discount) => set({ discount }),
      setNote: (note) => set({ note }),
      clear: () => set({ items: [], customer: null, discount: { type: 'percent', value: 0 }, note: '' }),

      holdCart: (label) => {
        const { items, customer, discount, note, heldCarts } = get();
        if (!items.length) return { ok: false, error: 'Cart is empty' };
        set({
          heldCarts: [{ id: uid('hold'), label: label || `Hold #${heldCarts.length + 1}`, items, customer, discount, note, heldAt: new Date().toISOString() }, ...heldCarts],
          items: [],
          customer: null,
          discount: { type: 'percent', value: 0 },
          note: '',
        });
        return { ok: true };
      },
      resumeCart: (id) => {
        const { heldCarts, items } = get();
        const held = heldCarts.find((h) => h.id === id);
        if (!held) return { ok: false };
        if (items.length) return { ok: false, error: 'Clear or hold the current cart first' };
        set({ items: held.items, customer: held.customer, discount: held.discount, note: held.note, heldCarts: heldCarts.filter((h) => h.id !== id) });
        return { ok: true };
      },
      deleteHeld: (id) => set({ heldCarts: get().heldCarts.filter((h) => h.id !== id) }),
    }),
    { name: 'rp-pos-cart' },
  ),
);

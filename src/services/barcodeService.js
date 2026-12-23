import { API_CONFIG } from '@/api/config';
import { realBarcodeService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getBusinessId } from './session';
import { generateEan13 } from '@/utils/barcode';

/**
 * Resolve a scanned/typed code to a product. Lookup order:
 * product barcode → variation barcode → SKU / variation SKU → serial number → IMEI.
 * Returns { product, variation, serial, matchedBy } or null.
 */
function resolveCode(code) {
  const q = String(code || '').trim().toLowerCase();
  if (!q) return null;
  const businessId = getBusinessId();
  const products = db.where('products', (p) => p.businessId === businessId && p.status !== 'archived');
  for (const p of products) {
    if (String(p.barcode).toLowerCase() === q) return { product: p, variation: null, serial: null, matchedBy: 'barcode' };
    const v = p.variations?.find((x) => x.barcode && x.barcode.toLowerCase() === q);
    if (v) return { product: p, variation: v, serial: null, matchedBy: 'variation barcode' };
  }
  for (const p of products) {
    if (String(p.sku).toLowerCase() === q) return { product: p, variation: null, serial: null, matchedBy: 'SKU' };
    const v = p.variations?.find((x) => x.sku && x.sku.toLowerCase() === q);
    if (v) return { product: p, variation: v, serial: null, matchedBy: 'variation SKU' };
  }
  const serial = db.where('serials', (s) => s.businessId === businessId && (s.serial.toLowerCase() === q || (s.imei && s.imei === q)))[0];
  if (serial) {
    const product = products.find((p) => p.id === serial.productId);
    if (product) return { product, variation: null, serial, matchedBy: serial.imei === q ? 'IMEI' : 'serial number' };
  }
  return null;
}

const mock = {
  async lookup(code) {
    await delay(60);
    return resolveCode(code);
  },
  /** Synchronous variant for the POS scanner hot path (mock only) */
  lookupSync: resolveCode,

  async generateUnique(prefix = '200') {
    await delay(50);
    const businessId = getBusinessId();
    const taken = new Set(db.where('products', (p) => p.businessId === businessId).flatMap((p) => [p.barcode, ...(p.variations || []).map((v) => v.barcode)]));
    let code;
    do code = generateEan13(prefix);
    while (taken.has(code));
    return code;
  },
};

export const barcodeService = API_CONFIG.useMock ? mock : realBarcodeService;

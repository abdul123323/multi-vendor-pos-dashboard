/**
 * Resolve a scanned / typed code against already-loaded product & serial data.
 * Pure function so the POS hot path never waits on the network.
 *
 * Lookup order: product barcode → variation barcode → SKU → variation SKU → serial → IMEI.
 * Returns { product, variation, serial, matchedBy } or null.
 */
export function resolveScan(code, products = [], serials = []) {
  const q = String(code || '').trim().toLowerCase();
  if (!q) return null;
  const live = products.filter((p) => p.status === 'active');
  for (const p of live) {
    if (String(p.barcode || '').toLowerCase() === q) return { product: p, variation: null, serial: null, matchedBy: 'barcode' };
    const v = p.variations?.find((x) => x.barcode && x.barcode.toLowerCase() === q);
    if (v) return { product: p, variation: v, serial: null, matchedBy: 'variation barcode' };
  }
  for (const p of live) {
    if (String(p.sku || '').toLowerCase() === q) return { product: p, variation: null, serial: null, matchedBy: 'SKU' };
    const v = p.variations?.find((x) => x.sku && x.sku.toLowerCase() === q);
    if (v) return { product: p, variation: v, serial: null, matchedBy: 'variation SKU' };
  }
  const serial = serials.find((s) => s.serial.toLowerCase() === q || (s.imei && s.imei === q));
  if (serial) {
    const product = live.find((p) => p.id === serial.productId);
    if (product) return { product, variation: null, serial, matchedBy: serial.imei === q ? 'IMEI' : 'serial number' };
  }
  return null;
}

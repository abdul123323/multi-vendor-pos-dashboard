/** Compute the EAN-13 check digit for a 12-digit string */
export function ean13CheckDigit(code12) {
  const digits = String(code12).replace(/\D/g, '').slice(0, 12).split('').map(Number);
  const total = digits.reduce((acc, d, i) => acc + d * (i % 2 === 0 ? 1 : 3), 0);
  return (10 - (total % 10)) % 10;
}

export const toEan13 = (code12) => `${code12}${ean13CheckDigit(code12)}`;

export function isValidEan13(code) {
  const s = String(code);
  return /^\d{13}$/.test(s) && ean13CheckDigit(s.slice(0, 12)) === Number(s[12]);
}

/** Generate a random, valid EAN-13 within the in-store (2xx) prefix range */
export function generateEan13(prefix = '200') {
  let body = String(prefix);
  while (body.length < 12) body += Math.floor(Math.random() * 10);
  return toEan13(body);
}

/** Validate a value for a given JsBarcode format, returning an error string or null */
export function validateBarcodeValue(value, fmt = 'CODE128') {
  if (!value) return 'Barcode value is required';
  if (fmt === 'EAN13' && !isValidEan13(value)) return 'EAN-13 requires 13 digits with a valid check digit';
  if (fmt === 'UPC' && !/^\d{12}$/.test(value)) return 'UPC-A requires exactly 12 digits';
  if (fmt === 'CODE39' && !/^[0-9A-Z\-. $/+%]+$/.test(value)) return 'CODE39 supports A–Z, 0–9 and - . $ / + % space';
  return null;
}

export const BARCODE_FORMATS = [
  { value: 'CODE128', label: 'Code 128 (alphanumeric)' },
  { value: 'EAN13', label: 'EAN-13 (retail)' },
  { value: 'UPC', label: 'UPC-A' },
  { value: 'CODE39', label: 'Code 39' },
];

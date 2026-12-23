import { body } from 'express-validator';
import { str, num, oneOf } from './common.js';

/** Fresh chains per call (express-validator chains are mutable, never share them between create/update). */
export const productRules = (update = false) => [
  str('name', 'Name', { required: !update, max: 200 }),
  str('sku', 'SKU', { required: !update, max: 80 }),
  str('barcode', 'Barcode', { required: false, max: 80 }),
  num('costPrice', 'Cost price', { required: !update }),
  num('sellingPrice', 'Selling price', { required: !update }),
  num('taxRate', 'Tax rate', { required: false }),
  num('minStock', 'Minimum stock', { required: false }),
  oneOf('unit', ['pcs', 'kg', 'g', 'l', 'box', 'pack'], 'Unit'),
  oneOf('status', ['active', 'inactive', 'archived'], 'Status'),
  body('variations').optional().isArray({ max: 100 }).withMessage('Variations must be a list'),
  body('variations.*.name').optional().isString().trim().notEmpty().withMessage('Variation name is required'),
  body('variations.*.priceAdjustment').optional().isFloat().withMessage('Price adjustment must be a number').toFloat(),
  body('images').optional().isArray({ max: 10 }).withMessage('At most 10 images'),
  body('openingStock.qty').optional().isFloat({ min: 0 }).withMessage('Opening quantity must be ≥ 0').toFloat(),
];

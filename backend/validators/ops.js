import { body } from 'express-validator';
import { str, num, oneOf, email } from './common.js';

const arr = (f, label, min = 1) => body(f).isArray({ min }).withMessage(`${label} must contain at least ${min} item(s)`);

export const saleRules = [
  str('branchId', 'Branch'),
  str('customerId', 'Customer', { required: false }),
  arr('items', 'Cart'),
  body('items.*.productId').isString().notEmpty().withMessage('Each item needs a productId'),
  body('items.*.qty').isFloat({ gt: 0 }).withMessage('Each item needs a quantity greater than zero'),
  body('payments').optional().isArray().withMessage('payments must be a list'),
  body('payments.*.amount').optional().isFloat({ min: 0 }).withMessage('Payment amount must be ≥ 0'),
  body('payments.*.method').optional().isString(),
  oneOf('discount.type', ['percent', 'fixed'], 'Discount type'),
  num('discount.value', 'Discount value', { required: false }),
];
export const returnRules = [arr('items', 'Return items'), oneOf('refundMethod', ['cash', 'card', 'bank', 'wallet', 'credit'], 'Refund method')];
export const paymentRules = [num('amount', 'Amount'), oneOf('method', ['cash', 'card', 'bank', 'wallet'], 'Method')];
export const partyPaymentRules = [num('amount', 'Amount'), oneOf('method', ['cash', 'card', 'bank'], 'Method')];

export const adjustRules = [
  str('productId', 'Product'), str('branchId', 'Branch'),
  oneOf('direction', ['in', 'out'], 'Direction', { required: true }),
  oneOf('kind', ['adjustment', 'stock'], 'Kind'),
  body('qty').optional().isFloat({ gt: 0 }).withMessage('Quantity must be greater than zero'),
  str('reason', 'Reason', { required: false }),
];
export const transferRules = [str('fromBranchId', 'Source branch'), str('toBranchId', 'Destination branch'), arr('items', 'Transfer items'), body('items.*.productId').isString().notEmpty()];

export const purchaseRules = [
  str('supplierId', 'Supplier'), str('branchId', 'Branch'), arr('items', 'Items'),
  body('items.*.productId').isString().notEmpty().withMessage('Each item needs a productId'),
  body('items.*.qty').isFloat({ gt: 0 }).withMessage('Quantity must be greater than zero'),
  body('items.*.cost').isFloat({ min: 0 }).withMessage('Cost must be ≥ 0'),
  num('taxRate', 'Tax rate', { required: false }), num('shipping', 'Shipping', { required: false }), num('paidAmount', 'Paid amount', { required: false }),
];
export const receiveRules = [arr('items', 'Items')];
export const purchaseStatusRules = [oneOf('status', ['ordered', 'cancelled'], 'Status', { required: true })];

export const employeeCreateRules = [str('name', 'Name'), email('email', { required: true }), body('password').isString().isLength({ min: 6 }).withMessage('Password must be at least 6 characters'), oneOf('role', ['business_owner', 'branch_manager', 'inventory_manager', 'cashier', 'accountant'], 'Role', { required: true }), str('phone', 'Phone', { required: false, max: 40 })];
export const employeeUpdateRules = [str('name', 'Name', { required: false }), email('email'), body('password').optional({ values: 'falsy' }).isLength({ min: 6 }).withMessage('Password must be at least 6 characters'), oneOf('role', ['business_owner', 'branch_manager', 'inventory_manager', 'cashier', 'accountant'], 'Role')];

export const businessRules = (create) => [
  str('name', 'Business name', { required: create }), oneOf('type', ['electronics', 'grocery', 'appliances', 'general'], 'Type', { required: create }),
  email('email'), num('taxRate', 'Tax rate', { required: false }),
  ...(create ? [str('owner.name', 'Owner name'), email('owner.email', { required: true }), body('owner.password').isString().isLength({ min: 6 }).withMessage('Owner password must be at least 6 characters')] : []),
];

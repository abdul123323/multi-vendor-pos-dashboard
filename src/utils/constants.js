export const ROLES = {
  SUPER_ADMIN: 'super_admin',
  OWNER: 'business_owner',
  BRANCH_MANAGER: 'branch_manager',
  INVENTORY_MANAGER: 'inventory_manager',
  CASHIER: 'cashier',
  ACCOUNTANT: 'accountant',
};

export const ROLE_LABELS = {
  super_admin: 'Super Admin',
  business_owner: 'Business Owner',
  branch_manager: 'Branch Manager',
  inventory_manager: 'Inventory Manager',
  cashier: 'Cashier',
  accountant: 'Accountant',
};

export const BUSINESS_ROLES = Object.values(ROLES).filter((r) => r !== ROLES.SUPER_ADMIN);

export const BUSINESS_TYPES = [
  { value: 'electronics', label: 'Electronics Store' },
  { value: 'grocery', label: 'Grocery Store' },
  { value: 'appliances', label: 'Home Appliances Store' },
  { value: 'general', label: 'General Retail Store' },
];

export const BUSINESS_TYPE_LABEL = Object.fromEntries(BUSINESS_TYPES.map((b) => [b.value, b.label]));

/** Permission keys — one per module, with view/manage granularity */
export const PERMISSIONS = [
  { key: 'dashboard.view', module: 'Dashboard', label: 'View dashboard' },
  { key: 'pos.use', module: 'POS', label: 'Use POS terminal' },
  { key: 'products.view', module: 'Products', label: 'View products' },
  { key: 'products.manage', module: 'Products', label: 'Create / edit / delete products' },
  { key: 'barcode.manage', module: 'Barcode', label: 'Generate & print barcodes' },
  { key: 'inventory.view', module: 'Inventory', label: 'View inventory' },
  { key: 'inventory.manage', module: 'Inventory', label: 'Adjust / transfer stock' },
  { key: 'sales.view', module: 'Sales', label: 'View sales' },
  { key: 'sales.refund', module: 'Sales', label: 'Process returns & refunds' },
  { key: 'purchases.view', module: 'Purchases', label: 'View purchases' },
  { key: 'purchases.manage', module: 'Purchases', label: 'Create & receive purchases' },
  { key: 'suppliers.manage', module: 'Suppliers', label: 'Manage suppliers' },
  { key: 'customers.manage', module: 'Customers', label: 'Manage customers' },
  { key: 'expenses.manage', module: 'Expenses', label: 'Manage expenses' },
  { key: 'employees.manage', module: 'Employees', label: 'Manage employees' },
  { key: 'branches.manage', module: 'Branches', label: 'Manage branches' },
  { key: 'reports.view', module: 'Reports', label: 'View reports' },
  { key: 'settings.manage', module: 'Settings', label: 'Manage business settings' },
];

const ALL = PERMISSIONS.map((p) => p.key);

export const ROLE_PERMISSIONS = {
  business_owner: ALL,
  branch_manager: ALL.filter((p) => !['settings.manage', 'branches.manage'].includes(p)),
  inventory_manager: [
    'dashboard.view', 'products.view', 'products.manage', 'barcode.manage', 'inventory.view',
    'inventory.manage', 'purchases.view', 'purchases.manage', 'suppliers.manage', 'reports.view',
  ],
  cashier: ['pos.use', 'products.view', 'sales.view', 'customers.manage'],
  accountant: [
    'dashboard.view', 'sales.view', 'purchases.view', 'expenses.manage', 'suppliers.manage',
    'customers.manage', 'reports.view', 'inventory.view',
  ],
};

export const UNITS = [
  { value: 'pcs', label: 'Piece', weighted: false },
  { value: 'kg', label: 'Kilogram', weighted: true },
  { value: 'g', label: 'Gram', weighted: true },
  { value: 'l', label: 'Liter', weighted: true },
  { value: 'box', label: 'Box', weighted: false },
  { value: 'pack', label: 'Pack', weighted: false },
];

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash' },
  { value: 'card', label: 'Card' },
  { value: 'bank', label: 'Bank Transfer' },
];

export const PAYMENT_METHOD_LABEL = { cash: 'Cash', card: 'Card', bank: 'Bank Transfer', split: 'Split', credit: 'On Account' };

export const DELIVERY_STATUSES = ['pending', 'scheduled', 'out_for_delivery', 'delivered'];
export const INSTALLATION_STATUSES = ['not_required', 'pending', 'scheduled', 'completed'];

export const MOVEMENT_TYPES = {
  sale: 'Sale',
  return: 'Return',
  purchase: 'Purchase Receive',
  adjustment_in: 'Adjustment (+)',
  adjustment_out: 'Adjustment (−)',
  stock_in: 'Stock In',
  stock_out: 'Stock Out',
  transfer_in: 'Transfer In',
  transfer_out: 'Transfer Out',
  opening: 'Opening Stock',
};

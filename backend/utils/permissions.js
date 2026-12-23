export const ROLES = { SUPER_ADMIN: 'super_admin', OWNER: 'business_owner', BRANCH_MANAGER: 'branch_manager', INVENTORY_MANAGER: 'inventory_manager', CASHIER: 'cashier', ACCOUNTANT: 'accountant' };
export const BUSINESS_ROLES = Object.values(ROLES).filter((r) => r !== ROLES.SUPER_ADMIN);

export const ALL_PERMISSIONS = [
  'dashboard.view', 'pos.use', 'products.view', 'products.manage', 'barcode.manage', 'inventory.view', 'inventory.manage',
  'sales.view', 'sales.refund', 'purchases.view', 'purchases.manage', 'suppliers.manage', 'customers.manage', 'expenses.manage',
  'employees.manage', 'branches.manage', 'reports.view', 'settings.manage',
];

// Keep in sync with src/utils/constants.js (frontend)
export const ROLE_PERMISSIONS = {
  business_owner: ALL_PERMISSIONS,
  branch_manager: ALL_PERMISSIONS.filter((p) => !['settings.manage', 'branches.manage'].includes(p)),
  inventory_manager: ['dashboard.view', 'products.view', 'products.manage', 'barcode.manage', 'inventory.view', 'inventory.manage', 'purchases.view', 'purchases.manage', 'suppliers.manage', 'reports.view'],
  cashier: ['pos.use', 'products.view', 'sales.view', 'customers.manage'],
  accountant: ['dashboard.view', 'sales.view', 'purchases.view', 'expenses.manage', 'suppliers.manage', 'customers.manage', 'reports.view', 'inventory.view'],
};

export const permissionsOf = (user) => {
  if (!user) return [];
  if (user.role === ROLES.SUPER_ADMIN) return ['*'];
  return Array.isArray(user.permissions) ? user.permissions : ROLE_PERMISSIONS[user.role] || [];
};
export const hasPermission = (user, perm) => {
  const p = permissionsOf(user);
  return p.includes('*') || p.includes(perm);
};

/** Centralised TanStack Query keys */
export const QK = {
  businesses: 'businesses',
  platformStats: 'platform-stats',
  plans: 'plans',
  systemSettings: 'system-settings',
  currentBusiness: 'current-business',
  branches: 'branches',
  products: 'products',
  categories: 'categories',
  brands: 'brands',
  batches: 'batches',
  serials: 'serials',
  movements: 'movements',
  transfers: 'transfers',
  sales: 'sales',
  returns: 'returns',
  purchases: 'purchases',
  customers: 'customers',
  suppliers: 'suppliers',
  expenses: 'expenses',
  expenseCategories: 'expense-categories',
  employees: 'employees',
  settings: 'settings',
  dashboard: 'dashboard',
  reports: 'reports',
  notifications: 'notifications',
  history: 'history',
};

/** Keys affected by any stock-changing operation */
export const STOCK_KEYS = [QK.products, QK.batches, QK.serials, QK.movements, QK.transfers, QK.dashboard, QK.reports, QK.notifications];

/**
 * Central mock-data entry point. `buildSeed()` returns a fresh, complete
 * dataset keyed by collection name. It is loaded into localStorage by
 * src/services/mock/mockDb.js on first run (or after "Reset demo data").
 */
import { plans, businesses, branches, systemSettings } from './platform';
import { users, demoAccounts } from './users';
import { categories, brands, products } from './catalog';
import { customers, suppliers, expenseCategories } from './parties';
import { generateTransactions } from './generators';

export const SEED_VERSION = 3;

export { demoAccounts };

export function buildSeed() {
  const base = {
    plans: structuredClone(plans),
    businesses: structuredClone(businesses),
    branches: structuredClone(branches),
    users: structuredClone(users),
    categories: structuredClone(categories),
    brands: structuredClone(brands),
    products: structuredClone(products),
    customers: structuredClone(customers),
    suppliers: structuredClone(suppliers),
    expenseCategories: structuredClone(expenseCategories),
  };
  const tx = generateTransactions(base);
  return {
    ...base,
    ...tx,
    systemSettings: [structuredClone(systemSettings)],
    customerPayments: [],
    supplierPayments: [],
  };
}

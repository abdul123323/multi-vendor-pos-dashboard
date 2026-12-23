# Mock Data

While `VITE_USE_MOCK` is not `false`, every service reads and writes a localStorage-backed mock database. All data is created in the browser, so nothing is hard-coded in page components.

## Seed files (`src/mock-data/`)

| File | Contents |
|---|---|
| `platform.js` | Subscription plans (Starter, Growth, Enterprise), businesses, branches, system settings |
| `users.js` | Demo users for every role, plus `demoAccounts` shown on the login page |
| `catalog.js` | Categories and subcategories, brands, products per business type (variations, serial, batch and weighted items, warranty, delivery and installation flags) |
| `parties.js` | Customers, suppliers, expense categories |
| `generators.js` | `defaultSettings(business)` and `generateTransactions()`, a deterministic generator using a seeded random source. It produces opening batches and serials matching stock, 60 days of sales, purchases, returns, transfers, expenses and stock movements |
| `index.js` | `buildSeed()`, which assembles every collection, and `SEED_VERSION` |

### Demo businesses

| ID | Name | Type | Status |
|---|---|---|---|
| `biz_techzone` | TechZone Electronics | electronics | active (Enterprise) |
| `biz_freshmart` | FreshMart Grocers | grocery | active (Growth) |
| `biz_homestyle` | HomeStyle Appliances | appliances | active (Growth) |
| `biz_urbanmart` | UrbanMart General Store | general | active (trial) |
| `biz_quickstop` | QuickStop Mini Mart | grocery | inactive (expired); its users cannot sign in |

### Demo logins

Super admin: `superadmin@retailpro.io` / `admin123`. Every other account uses the password `demo123`.

| Business | Accounts |
|---|---|
| TechZone | owner@, manager@, inventory@, cashier@, accountant@techzone.com |
| FreshMart | owner@, manager@, cashier@, inventory@freshmart.pk |
| HomeStyle | owner@, cashier@homestyle.com |
| UrbanMart | owner@urbanmart.co.uk |

`priya@techzone.com` is inactive and is useful for testing the inactive-account error. In mock mode, the password-reset token is the account's email address; the forgot-password screen shows a demo link.

## Persistence (`src/services/mock/mockDb.js`)

| localStorage key | Contents |
|---|---|
| `rp-db:<collection>` | One JSON array per collection (see below) |
| `rp-db-version` | Seed version. When it differs from `SEED_VERSION`, the database is wiped and reseeded |
| `rp-auth`, `rp-ui`, `rp-pos-cart` | Zustand stores for session, UI preferences and the POS cart |
| `rp-access-token`, `rp-refresh-token` | `tokenStorage`; used by the Axios client in real-API mode |

The collections are: `plans`, `businesses`, `branches`, `users`, `categories`, `brands`, `products`, `customers`, `suppliers`, `expenseCategories`, `batches`, `serials`, `movements`, `sales`, `purchases`, `expenses`, `returns`, `settings`, `transfers`, `systemSettings`, `customerPayments` and `supplierPayments`.

Mock services call `delay()` (`VITE_MOCK_DELAY`), so loading states are exercised. Writes that touch several collections, such as checkout, receiving stock and transfers, use `db.transaction()`. Records are scoped to the signed-in user's business through `services/session.js`.

## Resetting data

- **In the app:** sign in as Super Admin, open **System Settings**, then **Demo data → Reset**.
- **In the browser:** clear site data, or remove the `rp-db:*` keys and `rp-db-version`.
- **For all users after a seed change:** increment `SEED_VERSION` in `src/mock-data/index.js`.

## Removing the mock layer

Once every service has a real implementation, delete `src/mock-data/` and `src/services/mock/`, along with the `mock` objects and the `session.js` scoping helpers that are no longer referenced.

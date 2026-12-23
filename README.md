# RetailPro POS

Frontend for a multi-tenant retail POS and back-office SaaS. One application serves **electronics**, **grocery**, **home appliances** and **general retail** businesses, each with its own branches, catalog, inventory, staff, customers, suppliers, sales, purchases and reports.

> **Full stack.** The Express + MongoDB API lives in [`backend/`](backend/README.md) and every frontend service has a real-API implementation (`src/services/realApi.js`). Set `VITE_USE_MOCK=true` in `.env` to fall back to the offline localStorage demo.
>
> ```bash
> npm run setup                          # install frontend + backend
> cp backend/.env.example backend/.env   # set MONGODB_URI and JWT_SECRET
> npm run seed                           # demo data into MongoDB
> npm run dev:all                        # web :5173 + API :8000
> ```
> API reference: [backend/docs/API.md](backend/docs/API.md) · Postman collection: `backend/docs/RetailPro.postman_collection.json`

## Features

- **Authentication**: login, forgot/reset password, profile, change password, protected routes, role-based navigation, logout
- **Super Admin**: platform KPIs, business registration/management, activate/deactivate, subscription plans, system settings, demo-data reset
- **Business dashboard**: sales, revenue, profit, orders, low-stock alerts, top products, payment summary, branch performance (Recharts)
- **Catalog**: products (table/grid, search, filters, sort, pagination, bulk actions, variations, images), categories and subcategories, brands
- **Barcodes**: EAN-13/CODE128 generation, preview, label printing, lookup, USB/Bluetooth (keyboard-wedge) scanners, camera scanning
- **Inventory**: stock levels by branch, adjustments, stock in/out, transfers, movement history, valuation, batches with expiry (FIFO/FEFO), weighted units, serial/IMEI and warranty tracking, appliance delivery and installation records
- **POS terminal**: product search, scanner input, category filter, cart (Zustand), discounts, tax, cash/card/bank/split payments, change calculation, stock validation, serial selection, held carts, printable receipts
- **Sales**: sales history, invoice details, payment status, returns and refunds, invoice printing
- **Purchases**: purchase orders, receive stock (batches and serials), supplier payments
- **Customers and suppliers**: CRUD, balances, purchase and transaction history
- **Expenses, employees** (branch/role assignment, per-user permissions), **reports** (10 report types, CSV export, print) and **settings**
- Light, dark and system themes, collapsible sidebar, responsive layouts, skeletons, toasts, confirmation dialogs

## Tech stack

React 19 · Vite · JavaScript · Tailwind CSS v4 · React Router · TanStack Query · Axios · Zustand · React Hook Form · Zod · Lucide React · Recharts · Sonner · date-fns · JsBarcode · html5-qrcode

## Quick start

```bash
npm install
cp .env.example .env     # optional; defaults run in mock mode
npm run dev              # http://localhost:5173
npm run build            # production build → dist/
npm run preview          # serve the production build
```

Camera scanning needs a secure context: HTTPS or `localhost`.

## Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `VITE_API_BASE_URL` | `''` | Base URL of the backend REST API |
| `VITE_API_TIMEOUT` | `20000` | Axios timeout in milliseconds |
| `VITE_USE_MOCK` | `true` | `true` uses the mock DB. `false` uses real API services, which throw until they are implemented |
| `VITE_MOCK_DELAY` | `250` | Simulated latency for mock calls in milliseconds |

## Demo accounts

The login page has one-click buttons for these accounts.

| Role | Email | Password |
|---|---|---|
| Super Admin | superadmin@retailpro.io | admin123 |
| Owner · Electronics (TechZone) | owner@techzone.com | demo123 |
| Owner · Grocery (FreshMart) | owner@freshmart.pk | demo123 |
| Owner · Appliances (HomeStyle) | owner@homestyle.com | demo123 |
| Owner · General retail (UrbanMart) | owner@urbanmart.co.uk | demo123 |
| Branch Manager | manager@techzone.com | demo123 |
| Inventory Manager | inventory@techzone.com | demo123 |
| Cashier | cashier@techzone.com | demo123 |
| Accountant | accountant@techzone.com | demo123 |

To restore the seed data, sign in as Super Admin and go to **System Settings → Demo data → Reset**.

## Documentation

- [Architecture](docs/ARCHITECTURE.md)
- [Folder structure](docs/FOLDER_STRUCTURE.md)
- [Modules](docs/MODULES.md)
- [Mock data](docs/MOCK_DATA.md)
- [API integration preparation](docs/API_INTEGRATION.md)

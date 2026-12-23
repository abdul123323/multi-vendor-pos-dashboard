# RetailPro POS — Backend API

Express + MongoDB (Mongoose) + JWT REST API for the RetailPro POS frontend that lives one folder up.
It implements exactly the contract the frontend services expect, so the React UI is unchanged: it only switches from
the localStorage mock to this API (`VITE_USE_MOCK=false`).

## How the spec maps onto this app

| Spec term | In this project |
|---|---|
| Vendor | **Business** (a tenant). Super admin creates / activates / deactivates them (`/admin/businesses`). |
| Super Admin | `super_admin` (platform only — cannot read tenant data) |
| Admin | `business_owner` (full control of one business) |
| Vendor staff | `branch_manager`, `inventory_manager`, `cashier`, `accountant` (permission based) |
| Orders | **Sales** (`/sales`) incl. returns/refunds, payments, delivery/installation |
| Vendor sales summary / products / order history | `/admin/businesses/:id` (stats) and the tenant's own `/reports`, `/products`, `/sales` |

Order statuses: `completed`, `partially_returned`, `returned` (a POS sale is completed at checkout); payment status: `paid`, `partial`, `unpaid`, `partially_refunded`, `refunded`.

## Requirements
* Node.js 20+
* MongoDB 6+ (local or Atlas). For multi-document transactions use a replica set / Atlas. A standalone `mongod` also works (see "Consistency").

## Setup
```bash
# from the project root
npm run setup                  # installs frontend + backend dependencies
cp backend/.env.example backend/.env   # then edit MONGODB_URI and JWT_SECRET
npm run seed                   # loads the demo businesses / products / sales into MongoDB
npm run dev:all                # frontend http://localhost:5173  +  API http://localhost:8000/api
```
Windows (cmd): `copy backend\.env.example backend\.env`.
Frontend `.env` (already created): `VITE_API_BASE_URL=http://localhost:8000/api`, `VITE_USE_MOCK=false`.

Demo logins after seeding: `superadmin@retailpro.io / admin123`; everyone else `demo123`
(`owner@techzone.com`, `owner@freshmart.pk`, `owner@homestyle.com`, `manager@techzone.com`, `inventory@techzone.com`, `cashier@techzone.com`, `accountant@techzone.com`).
`npm run seed -- --reset` wipes and reloads. Change or delete these accounts before going live.

### Environment variables (`backend/.env`)
| Name | Purpose |
|---|---|
| `PORT` | API port (8000) |
| `MONGODB_URI` | MongoDB connection string |
| `JWT_SECRET` | ≥ 32 random chars in production (`openssl rand -hex 48`) |
| `JWT_EXPIRES_IN` | token lifetime, default `7d` |
| `CORS_ORIGINS` | comma-separated allowed frontend origins |
| `BCRYPT_ROUNDS`, `PASSWORD_MIN_LENGTH` | password hashing / policy |
| `FRONTEND_URL` | used in password-reset links |
| `EXPOSE_RESET_TOKEN` | dev only: return the reset token in the forgot-password response (ignored in production) |
| `AUTH_RATE_LIMIT_MAX` | login/forgot attempts per 15 min per IP |

## Folder structure
```
backend/
  server.js  app.js
  config/        env + MongoDB connection
  models/        Mongoose models (one tenant key `businessId` on every business document)
  controllers/   HTTP layer
  services/      business logic (stock engine, sales, purchases, inventory, reports)
  routes/        route table + permissions (routes/index.js)
  middleware/    auth (JWT, RBAC, tenant), validation, error handler
  validators/    express-validator rules
  utils/         errors, unit-of-work (transactions), pricing, permissions
  scripts/       seed.js
  tests/         unit + integration tests
  docs/          API.md, Postman collection
```

## Security
* Passwords: bcrypt. Never returned (`select:false` + JSON transform). Reset tokens are stored hashed and expire in 30 min.
* JWT bearer auth; every request re-loads the user, so deactivated users/businesses and password changes take effect immediately.
* RBAC per route (`routes/index.js`) using the same permission list as the frontend. Super admin is blocked from tenant data; business users are blocked from `/admin`.
* **Tenant isolation:** every tenant query is filtered by `req.tenantId` taken from the token's user — never from the request body; all referenced ids (branch, category, customer, product…) are verified to belong to the same business; clients cannot set `businessId`, balances or stock.
* Server-authoritative sales: prices, tax and totals are recomputed on the server from the catalogue.
* helmet, CORS allow-list, rate-limited auth endpoints, 5 MB body limit, field whitelists, regex-escaped search, centralised error handler (no stack traces in production).

## Consistency (stock never goes wrong)
Stock only changes through `services/stockService.js`: an atomic `findOneAndUpdate` with `$inc` and a `stock >= qty` guard, so concurrent checkouts cannot oversell.
Multi-step operations (checkout, return, receive, transfer, adjust…) run in `runUnit()`:
* replica set / Atlas → a real MongoDB transaction;
* standalone mongod → compensating undo actions replay in reverse if a step fails.

## Tests
```bash
cd backend
npm run test:unit   # no database needed
npm test            # + integration tests (needs MongoDB: set TEST_MONGODB_URI=mongodb://127.0.0.1:27017/retailpro_test, or it downloads an in-memory MongoDB)
npm run seed:validate   # checks all demo records against the schemas without a database
```
See `docs/API.md` for endpoints/examples and `docs/RetailPro.postman_collection.json` for Postman (import → run folder "1 Auth" first).

## Known limitations
* No e-mail server: the password-reset link is printed in the API console (and returned when `EXPOSE_RESET_TOKEN=true` outside production). Plug an SMTP provider into `authController.forgotPassword`.
* Logout is client-side token disposal (stateless JWT); there is no refresh-token flow.
* Product images are stored as URL / data-URL strings (no file-upload endpoint).

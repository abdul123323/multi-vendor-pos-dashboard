# RetailPro POS API reference

Base URL `http://localhost:8000/api` · JSON · `Authorization: Bearer <accessToken>` on everything except `/auth/*` (public) and `/health`.

**Envelope.** Success: `{ "success": true, "data": …, "meta"?: { page, limit, total, pages } }`.
Error: `{ "success": false, "message": "…", "code": "VALIDATION", "errors"?: { "field": "message" } }` with HTTP 400/401/403/404/409/422/429/500.

**Lists.** Without `limit` a list returns the full array (max 5 000, newest first). With `?page=1&limit=20&search=…&sort=-createdAt` it is paginated and `meta` is returned. Many lists accept exact filters (e.g. `/products?status=active&categoryId=…`, `/sales?paymentStatus=unpaid&from=2026-01-01&to=2026-01-31&branchId=…`).

## Roles → permissions
| Role | Permissions |
|---|---|
| `super_admin` | platform routes only (`/admin/*`, `/plans`, `/notifications`, `/auth/*`) |
| `business_owner` | everything in the business |
| `branch_manager` | all except `settings.manage`, `branches.manage` |
| `inventory_manager` | dashboard, products, barcode, inventory, purchases, suppliers, reports |
| `cashier` | `pos.use`, `products.view`, `sales.view`, `customers.manage` (sells only in own branch) |
| `accountant` | dashboard, sales/purchases view, expenses, suppliers, customers, reports, inventory view |

An employee can have a custom permission list (`PUT /employees/:id/permissions`) overriding the role default.

## Endpoints
### Auth (public unless noted)
| Method & path | Notes |
|---|---|
| `POST /auth/login` | `{email,password}` → `{user,business,accessToken}` |
| `POST /auth/register` | only when System Settings → allowSelfRegistration |
| `POST /auth/forgot-password` | `{email}` — same reply whether or not the account exists |
| `POST /auth/reset-password` | `{token,password}` single use, 30 min |
| `POST /auth/logout`, `GET /auth/me` | token |
| `PUT /auth/profile` | `{name,phone,avatar}` |
| `POST /auth/change-password` | `{currentPassword,newPassword}` → new `accessToken` |

### Platform (super admin)
`GET /admin/businesses` · `GET /admin/businesses/stats` · `POST /admin/businesses` (`{name,type,…,owner:{name,email,password}}`) · `GET|PUT|DELETE /admin/businesses/:id` · `PATCH /admin/businesses/:id/status` `{status:"active|inactive"}` · `POST|PUT /admin/businesses/:id/branches` · `DELETE /admin/branches/:branchId` · `GET|PUT /admin/system` · `POST|PUT|DELETE /admin/plans[/:id]`. Any user: `GET /plans`, `GET /notifications`.

### Business (needs `requireTenant`)
| Resource | Routes (permission) |
|---|---|
| Profile | `GET /business`, `PUT /business` (settings.manage) |
| Settings | `GET /settings`, `PUT /settings/:section` (store, tax, invoice, receipt, barcode, notifications; settings.manage) |
| Products | `GET /products`, `GET /products/:id` (products.view or pos.use); `POST`, `PUT /:id`, `DELETE /:id`, `POST /bulk-delete`, `POST /bulk-update` (products.manage); `GET /products/lookup/:code`; `GET /products/generate-barcode` |
| Categories / brands | `/categories`, `/brands` CRUD (read: products.view; write: products.manage) |
| Branches | `/branches` CRUD (write: branches.manage) |
| Customers | `/customers` CRUD, `GET /:id/history`, `POST /:id/payments` |
| Suppliers | `/suppliers` CRUD, `GET /:id/history`, `POST /:id/payments` |
| Expenses | `/expenses`, `/expense-categories` CRUD (expenses.manage) |
| Sales (orders) | `GET /sales`, `GET /sales/:id`, `POST /sales` (pos.use), `POST /sales/:id/returns` (sales.refund), `GET /sales/returns`, `PUT /sales/:id/fulfillment`, `POST /sales/:id/payments` |
| Inventory | `GET /inventory/{batches,serials,movements,transfers}`, `POST /inventory/adjust`, `POST /inventory/transfer`, `POST /inventory/batches/:id/write-off`, `PUT /inventory/serials/:id` |
| Purchases | `GET/POST /purchases`, `GET/PUT/DELETE /purchases/:id`, `POST /:id/receive`, `PATCH /:id/status`, `POST /:id/payments` |
| Employees | `/employees` CRUD, `PUT /employees/:id/permissions` (employees.manage) |
| Dashboard / reports | `GET /reports/dashboard`, `GET /reports/:type` — type ∈ sales, profit, purchases, inventory, valuation, expenses, customers, products, branches, payments. Query: `from`, `to` (YYYY-MM-DD), `branchId` |

## Examples
**Login**
```http
POST /api/auth/login
{ "email": "owner@techzone.com", "password": "demo123" }
```
```json
{ "success": true, "data": { "user": { "id": "usr_tz_owner", "name": "Daniel Carter", "role": "business_owner", "businessId": "biz_techzone" },
  "business": { "id": "biz_techzone", "name": "TechZone Electronics" }, "accessToken": "eyJ…" } }
```
Wrong password → `401 { "success": false, "message": "Invalid email or password", "code": "INVALID_CREDENTIALS" }`.

**Create product**
```http
POST /api/products
{ "name": "Cola 1L", "sku": "COLA-1", "barcode": "6001234567890", "costPrice": 1, "sellingPrice": 2, "unit": "pcs", "minStock": 5,
  "openingStock": { "branchId": "br_…", "qty": 20 } }
```
→ `201 { "data": { "id": "prd_…", "stock": { "br_…": 20 }, … } }`; duplicate SKU → `422 { "code": "DUPLICATE", "errors": { "sku": "SKU must be unique" } }`.

**Checkout (order)** — the client sends *what* is sold; prices/tax/totals are computed by the server
```http
POST /api/sales
{ "branchId": "br_…", "customerId": null,
  "items": [ { "productId": "prd_…", "qty": 4, "variation": "", "serials": [] } ],
  "discount": { "type": "percent", "value": 0 },
  "payments": [ { "method": "cash", "amount": 20 } ] }
```
→ `201` sale with `invoiceNo`, `subtotal`, `taxTotal`, `total`, `change`, `amountDue`, `paymentStatus`, line items with batch/serial allocation.
Errors: `422 INSUFFICIENT_STOCK`, `422 UNDERPAID` (paid less than total without a customer), `422` serial not available.

**Return**
```http
POST /api/sales/:id/returns
{ "items": [ { "productId": "prd_…", "qty": 1 } ], "refundMethod": "cash", "reason": "Damaged", "restock": true }
```

**Stock in / out / adjustment**
```http
POST /api/inventory/adjust
{ "productId": "prd_…", "branchId": "br_…", "direction": "in", "qty": 10, "kind": "stock", "reason": "Delivery" }
```
`kind: "stock"` → movement types `stock_in` / `stock_out`; `kind: "adjustment"` → `adjustment_in` / `adjustment_out`. Serial-tracked products take `serials:[{serial,imei}]` (in) or `serialIds:[…]` (out). Low-stock products are listed in `GET /reports/dashboard` → `lowStock` and `GET /notifications`.

**Dashboard** `GET /api/reports/dashboard?from=2026-01-01&to=2026-01-31&branchId=all` → `{ range, kpis:{totalSales,totalRevenue,totalProfit,totalOrders,totalProducts,totalCustomers,avgOrderValue,change}, series[], topProducts[], paymentSummary[], branchPerformance[], recentTransactions[], lowStock[] }`, all aggregated from real records.

## Postman
1. Import `docs/RetailPro.postman_collection.json`. Variable `baseUrl` = `http://localhost:8000/api`.
2. Run **0 Health** (checks the DB connection), then **1 Auth → Login (business owner)**; the token is stored automatically.
3. Run folders 3 → 10 in order (ids are captured into collection variables). Run **Login (super admin)** before folder 2.
4. Role tests: log in as `cashier@techzone.com` and call `POST /products` (expect 403) or `GET /reports/dashboard` (403); log in as `owner@techzone.com` and call `GET /admin/businesses` (403); log in as super admin and call `GET /products` (403).
5. Isolation test: log in as `owner@freshmart.pk` and request a product id that belongs to TechZone → 404.

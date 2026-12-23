# Modules

Each module lives in `src/features/<module>/` and gets its data through hooks in `src/hooks/useData.js`. The permission keys listed below come from `utils/constants.js`.

## Auth (`features/auth`)
Login with Zod validation, demo quick-login buttons, forgot password, reset password, profile (name, phone, avatar), change password, and 403/404 status pages. Uses `authService`: `login`, `logout`, `me`, `forgotPassword`, `resetPassword`, `changePassword`, `updateProfile`. A session is stored in `authStore` by `setSession`. Logout clears both the store and the query cache.

## Super Admin (`features/super-admin`, `features/businesses`)
Super Admin covers platform KPIs (total, active and inactive businesses, users, branches), subscription overview, plan CRUD, and system settings with a demo-data reset. Business management covers listing, registration and editing (type, logo upload, contact, tax, currency, address), the details page with its branches, and activation/deactivation. Uses `businessService`, `planService` and `systemService`. Route: `/admin/*`.

## Branches (`features/branches`)
CRUD for a business's branches (`branches.manage`). The active branch is chosen in the navbar (`authStore.activeBranchId`) and scopes POS and inventory views.

## Dashboard (`features/dashboard`)
KPI cards showing change against the previous period, revenue/profit trend, top-selling products, payment summary, branch performance, recent transactions and low-stock alerts. Has date-range and branch filters. Uses `reportService.getDashboard`. Permission: `dashboard.view`.

## Products, Categories, Brands (`features/products`, `categories`, `brands`)
Products have table and grid views, search, filters (category, brand, status, stock), sorting, pagination and bulk delete/status changes. Each product has a full form with images, SKU, barcode, category/subcategory, brand, cost and selling price, tax, unit, minimum stock, variations, status and type-specific flags (serial, batch, weighted, warranty, delivery, installation), plus a details page. Categories (with subcategories) and brands have CRUD with search and pagination. Permissions: `products.view`, `products.manage`.

## Barcode (`features/barcode`)
Lookup by barcode, SKU, serial or IMEI; EAN-13 and CODE128 generation (`barcodeService.generateUnique`, `utils/barcode.js`); preview; and label sheet printing driven by barcode settings. Input can come from manual entry, USB/Bluetooth keyboard-wedge scanners (`useBarcodeScanner`) or the camera (`CameraScanner`, html5-qrcode). Permission: `barcode.manage`.

## Inventory (`features/inventory`)
- Overview, current stock per branch, low-stock alerts, valuation
- Stock in, out and adjustments (`inventoryService.adjust`) and branch-to-branch transfers (`transfer`)
- Stock movement history
- Grocery: batches with expiry, FIFO/FEFO ordering, write-off of expired batches, weighted units (kg/g/l)
- Electronics: serial and IMEI tracking, warranty
- Appliances: warranty expiry, delivery and installation records

Permissions: `inventory.view`, `inventory.manage`.

## POS Terminal (`features/pos`, route `/pos`)
Full-screen checkout.

- **Left side:** search by name or SKU, scanner input (keyboard wedge plus camera), category filter, product grid showing image, price and branch stock.
- **Right side:** cart (Zustand `posStore`) with quantity controls, weighted quantities, serial-number selection for serialized items, line removal, discount (percent or fixed), tax, subtotal and grand total. All totals come from `utils/pos.calculateCart`, the same function the sales service uses.
- **Payment:** cash, card, bank transfer or split; amount received; change calculation; and validation that non-cash payments cannot exceed the total and that an underpayment requires a customer.
- **Checkout:** `salesService.create` re-validates stock per branch, allocates serials and FEFO batches, decrements stock, logs movements and generates the invoice number from settings. After a sale it shows a success screen and a printable thermal or A4 receipt.

Held carts are supported, and checkout is blocked when stock is insufficient. Scan resolution order (`utils/scan.resolveScan`) is barcode, variation barcode, SKU, serial, then IMEI. Permission: `pos.use`.

Components (`components/pos/`):

| File | Role |
|---|---|
| `PosProductGrid` | Product tiles with remaining branch stock (stock minus what is already in the cart) |
| `PosCart` | Cart lines, serial chips, discount, note, totals, hold / clear / pay |
| `AddItemModal` | Collects a variation, a serial/IMEI and/or a weight before an item can be added |
| `CheckoutModal` | Cash (quick-cash amounts), card, bank transfer and split payments, change and on-account balance |
| `SaleCompleteModal` | Success summary, receipt preview, thermal / A4 printing |
| `HeldCartsModal` | Resume or discard parked carts |
| `Receipt`, `CameraScanner` | Shared with the Sales and Barcode modules |

Scanning a serial number or IMEI adds that exact unit. Scanning a standard product again increases its quantity. Products with variations, serials or weight units open `AddItemModal` first.

Keyboard shortcuts: **F2** focus search, **Enter** add the typed or scanned code, **F8** hold cart, **F9** checkout, **Esc** close a dialog. On screens narrower than `lg`, a bottom bar switches between the product grid and the cart.

## Sales (`features/sales`)
- Sales listing with date range, search, status filters and pagination
- Sale details with invoice, payments, serials, batch allocations, and delivery/installation fulfilment (`updateFulfillment`)
- Recording balance payments (`recordPayment`) and printing invoices
- Returns and refunds: `processReturn`, partial or full, with optional restocking and refund by cash, card, bank or store credit; the Returns page lists them

Permissions: `sales.view`, `sales.refund`.

## Purchases (`features/purchases`)
- Purchase order listing and history, create and edit drafts (supplier, branch, product lines, quantity and cost, tax, shipping, expected date, status), and details
- Receive stock with `purchaseService.receive`, which supports partial receipts, batch number and expiry for batch items, and serial/IMEI entry for serialized items, and updates inventory
- Status changes (`setStatus`), supplier payments (`recordPayment`) and deletion of draft or cancelled orders

Permissions: `purchases.view`, `purchases.manage`.

## Suppliers and Customers (`features/suppliers`, `features/customers`)
CRUD, contact information, balances (payable or receivable), purchase history, and a transaction ledger with payments (`makePayment` / `receivePayment`). Permissions: `suppliers.manage`, `customers.manage`.

## Expenses (`features/expenses`)
Expense CRUD with expense categories, date filters and totals. Permission: `expenses.manage`.

## Employees (`features/employees`)
Listing, add and edit, details, branch assignment, role assignment, status, and a per-employee permission matrix (`updatePermissions`). Permission: `employees.manage`.

## Reports (`features/reports`)
`reportService.getReport(type, { from, to, branchId })` supports these types: `sales`, `profit`, `purchases`, `inventory`, `valuation`, `expenses`, `customers`, `products`, `branches` and `payments`. Each report has date-range and branch filters, summary cards, Recharts charts, tables, CSV export and printing. Permission: `reports.view`.

## Settings (`features/settings`)
Settings are stored per business through `settingsService.get` and `update(section, data)`:

| Section | Settings |
|---|---|
| `store` | negative stock, require customer, default payment, quick cash amounts |
| `tax` | name, default rate, prices include tax |
| `invoice` | prefix, next number, footer, terms |
| `receipt` | header, footer, logo, tax breakdown, cashier, barcode, paper width |
| `barcode` | format, size, label layout |
| `notifications` | notification preferences |

The page also covers the business profile and currency (`businessService.updateCurrent`), branch settings, user and theme settings (`uiStore`). Permission: `settings.manage`.

# Folder Structure

```
retailpro-pos/
├── .env.example            Environment variables (API URL, mock mode)
├── index.html
├── vite.config.js          React + Tailwind plugins, @ alias, chunking
├── jsconfig.json           @/* → src/* for editor IntelliSense
├── public/                 Static assets (favicon)
├── docs/                   Project documentation
└── src/
    ├── main.jsx            React root
    ├── App.jsx             QueryClientProvider, router, toaster, confirm host, 401 listener
    ├── index.css           Tailwind import, design tokens, component classes, print rules
    ├── api/
    │   ├── config.js       API_CONFIG from env (baseURL, timeout, useMock, mockDelay)
    │   ├── axiosClient.js  Axios instance, JWT request interceptor, 401/refresh handling
    │   ├── tokenStorage.js Access/refresh token persistence
    │   ├── errorHandler.js AppError + normalizeError
    │   └── queryClient.js  TanStack QueryClient with global error toasts
    ├── services/           One file per domain; mock or API stub chosen by env
    │   ├── authService.js, businessService.js (+ planService, systemService), branchService.js,
    │   │   productService.js, categoryService.js (+ brandService), brandService.js (re-export),
    │   │   inventoryService.js, barcodeService.js, salesService.js, purchaseService.js,
    │   │   customerService.js, supplierService.js, employeeService.js, expenseService.js,
    │   │   reportService.js, settingsService.js, notificationService.js
    │   ├── session.js      Current tenant/user accessors for mock scoping
    │   ├── apiNotReady.js  Stubs that throw until real endpoints are implemented
    │   └── mock/
    │       ├── mockDb.js        localStorage collections, transactions, reset
    │       ├── createMockCrud.js Generic scoped CRUD factory
    │       └── stockEngine.js   Stock, batch, serial and movement bookkeeping
    ├── mock-data/          Seed data (platform, users, catalog, parties, generators)
    ├── hooks/              queryKeys, useCrud, useData, useLookups, useTableState,
    │                       useBarcodeScanner, useBranch
    ├── store/              Zustand: authStore, uiStore, posStore
    ├── routes/             AppRouter, guards, navigation (sidebar config)
    ├── layouts/            AppLayouts: Auth, SuperAdmin, Business, POS shells
    ├── components/
    │   ├── common/         ui primitives, Button, Dropdown, RowActions, DateRangeFilter, BarcodeSvg
    │   ├── layout/         Sidebar, Navbar
    │   ├── forms/          fields (Input, Select, Textarea, Checkbox, Switch, ImageUpload), EntityFormModal
    │   ├── tables/         DataTable, Pagination, TableToolbar, BulkBar, CrudPage
    │   ├── modals/         Modal, ConfirmDialog, PaymentModal
    │   ├── charts/         TrendChart, BarsChart, DonutChart, Legend
    │   └── pos/            PosProductGrid, PosCart, AddItemModal, CheckoutModal,
    │                       SaleCompleteModal, HeldCartsModal, Receipt, CameraScanner
    ├── features/           One folder per module (see MODULES.md)
    │   auth · super-admin · businesses · branches · dashboard · products · categories ·
    │   brands · barcode · inventory · pos · sales · purchases · suppliers · customers ·
    │   expenses · employees · reports · settings
    └── utils/              helpers (format, CSV, list processing), constants (roles,
                            permissions, units), pos (cart maths), scan, barcode, print, validation
```

## Conventions

- Import with the `@/` alias, never with deep relative paths.
- Pages are default exports under `features/<module>/`, lazy-loaded by the router.
- Feature-specific helpers stay in their feature folder, for example `inventoryUi.jsx` and `productUi.jsx`. Anything reused across features goes to `components/`.
- New data access means three steps: add a service method, add a hook in `hooks/useData.js`, then use the hook in the page.

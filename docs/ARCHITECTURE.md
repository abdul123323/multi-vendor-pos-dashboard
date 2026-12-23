# Frontend Architecture

## Layers

```
Page / component (src/features, src/components)
        │  uses
Query & mutation hooks (src/hooks — TanStack Query)
        │  call
Services (src/services/*Service.js)  ← one stable, promise-based contract
        │  resolve to
 ┌──────┴────────────────────────┐
 Mock implementation              Real implementation
 (services/mock/mockDb.js,        (axiosClient, filled in from the
  localStorage)                    backend API documentation)
```

- **UI never touches data sources.** Pages import hooks only. Hard-coded data does not appear inside page components.
- **Hooks** (`src/hooks/useData.js`) wrap each service method in `useQuery` or `useAppMutation`. Query keys are centralised in `hooks/queryKeys.js` (`QK`). Mutations invalidate the keys they affect; for example, any stock-changing call invalidates `STOCK_KEYS` (products, batches, serials, movements, transfers, dashboard, reports, notifications).
- **`createCrudHooks(key, service)`** (`hooks/useCrud.js`) produces `useList`, `useGet`, `useCreate`, `useUpdate`, `useRemove`, `useBulkRemove` and `useBulkUpdate` for any service that follows the CRUD contract.
- **Services** each export one object. The export is chosen at module load: `API_CONFIG.useMock ? mock : apiStub(name, methods)`. Mock and real implementations share method names and signatures, so changing data source touches no UI code.
- **Mock layer**: `mockDb` (localStorage collections), `createMockCrud` (generic scoped CRUD) and `stockEngine` (stock, batch, serial and movement bookkeeping used by sales, returns, purchases, adjustments and transfers). Multi-collection writes run inside `db.transaction()`.
- **Tenant scoping**: `services/session.js` reads the signed-in user's `businessId` from the auth store, and mock services filter records by it. A real backend will normally scope by JWT.

## Error handling

Every error, mock or HTTP, is normalised to `AppError { message, status, code, fieldErrors }` by `api/errorHandler.js`. The global `QueryCache` and `MutationCache` (`api/queryClient.js`) show these errors as toasts. A query or mutation can opt out with `meta: { silent: true }`. Queries retry once, except on 4xx responses.

## State management

| Store | File | Persisted key | Holds |
|---|---|---|---|
| Auth | `store/authStore.js` | `rp-auth` | user, business, access token, active branch, `can(perm)` |
| UI | `store/uiStore.js` | `rp-ui` | theme, sidebar collapse, mobile sidebar, compact tables, read notifications |
| POS cart | `store/posStore.js` | `rp-pos-cart` | cart lines, customer, discount, note, held carts |

Server data lives only in the TanStack Query cache, never in Zustand.

## Routing and guards

`routes/AppRouter.jsx` uses `createBrowserRouter` with lazy-loaded pages and four layouts:

| Layout | Base path | Guard |
|---|---|---|
| `AuthLayout` | `/login`, `/forgot-password`, `/reset-password` | `GuestRoute` (redirects signed-in users home) |
| `SuperAdminLayout` | `/admin/*` | `ProtectedRoute roles={['super_admin']}` |
| `BusinessLayout` | `/app/*` | `ProtectedRoute area="business"` plus a per-route `RequirePerm` |
| `PosLayout` (full screen) | `/pos` | `ProtectedRoute area="business" perm="pos.use"` |

`homePathFor(user)` picks the landing page: `/admin` for super admins, otherwise `/app`, `/pos`, `/app/products` or the profile page, depending on permissions. A missing permission renders a 403 page. Unknown paths render a 404 page.

## Permissions

Permission keys are defined in `utils/constants.js` (`PERMISSIONS`), such as `pos.use`, `inventory.manage` and `sales.refund`. `ROLE_PERMISSIONS` maps each role to its default keys. An employee can override these with an explicit `permissions` array, edited on the Employees screen. Permissions are resolved by `getUserPermissions(user)`, and a super admin gets `*`.

Permissions control three things:
- Sidebar visibility (`routes/navigation.js`, `perm` per item)
- Route access (`RequirePerm`)
- In-page actions (`usePermission(perm)`)

## Theming and design system

- Tailwind CSS v4 via `@tailwindcss/vite`. Design tokens and component classes such as `card`, `input`, `th` and `td` live in `src/index.css`, together with the `brand-*` palette and the dark sidebar colour.
- Dark mode is class-based. `uiStore.setTheme` toggles `dark` on `<html>` and supports `light`, `dark` and `system`.
- Shared primitives are in `components/common/ui.jsx`: Card, Badge, StatusBadge, Skeleton, EmptyState, ErrorState, PageHeader, StatCard, Tabs, SearchInput, Avatar and InfoList. Other shared pieces are `Button`, `Dropdown`, `Modal`, `ConfirmDialog` (promise-based `confirm()`), `DataTable` with `useTableState` (search, filter, sort, pagination, selection), form fields, and chart wrappers using a colour-vision-deficiency-checked palette.
- Printing goes through a hidden iframe (`utils/print.js`), so only the receipt, invoice, label or report is printed. CSV export is handled by `utils/helpers.exportToCsv`.

## Build

`vite.config.js` defines the `@` alias to `src` and splits vendor code into `react`, `charts`, `barcode` and `vendor` chunks. Every page is code-split through `React.lazy`.

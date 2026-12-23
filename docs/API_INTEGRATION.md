# API Integration Preparation

> **No endpoints were invented.** This project contains no backend URLs, request bodies or response schemas. The real API will be implemented from the backend developer's documentation. Until that exists, every service has a working mock and a real-API stub that throws an error.

## Pieces already in place

| File | Role |
|---|---|
| `src/api/config.js` | `API_CONFIG` built from env: `baseURL` (`VITE_API_BASE_URL`), `timeout` (`VITE_API_TIMEOUT`), `useMock` (true unless `VITE_USE_MOCK=false`), `mockDelay` |
| `src/api/axiosClient.js` | Shared Axios instance. The request interceptor adds `Authorization: Bearer <token>` |
| `src/api/tokenStorage.js` | Reads and writes `rp-access-token` and `rp-refresh-token` in localStorage |
| `src/api/errorHandler.js` | `normalizeError` converts Axios and other errors to `AppError { message, status, code, fieldErrors }`, with friendly fallbacks for 400, 401, 403, 404, 422 and 500, timeouts and network errors. `extractMessage` and `extractFieldErrors` must be adjusted to the documented error format |
| `src/api/queryClient.js` | Global error toasts and a retry policy |
| `src/services/apiNotReady.js` | `apiStub(name, methods)` returns an object whose methods throw `API_NOT_INTEGRATED` |
| `src/App.jsx` | Listens for `rp:unauthorized`, then logs out, clears the cache and redirects to `/login` |

### How the response interceptor handles 401

On a 401 response, the interceptor calls `registerRefreshHandler(fn)`'s handler if one is registered. It queues concurrent requests, retries them with the new token, and on failure dispatches `rp:unauthorized`.

No refresh handler is registered today, because the refresh contract is unknown. So a 401 currently clears the tokens and signs the user out.

### How a service picks its implementation

Every service ends with the same pattern:

```js
export const salesService = API_CONFIG.useMock ? mock : apiStub('salesService', Object.keys(mock));
```

Pages and hooks only ever import `salesService`. Their code does not change when the implementation changes.

## Services prepared

`authService`, `businessService` (plus `planService` and `systemService`), `branchService`, `productService`, `categoryService` (plus `brandService`), `inventoryService`, `barcodeService`, `salesService`, `purchaseService`, `customerService`, `supplierService`, `employeeService`, `expenseService` (plus `expenseCategoryService`), `reportService`, `settingsService` and `notificationService`.

The method names and argument shapes of each mock are documented in JSDoc in its service file. They are the frontend's current expectations, not a backend contract.

## Integrating a service once documentation arrives

1. **Read the documented contract** for the module: paths, methods, request and response bodies, pagination, error format and auth headers.
2. **Write the real implementation** next to the mock in the same service file, keeping the method names the UI already uses:
   ```js
   import axiosClient from '@/api/axiosClient';
   const api = {
     list: (params) => axiosClient.get(/* documented path */, { params }).then((r) => /* documented mapping */),
     // ...
   };
   export const xService = API_CONFIG.useMock ? mock : api;
   ```
   If the backend returns a different shape, map it to the shape the UI expects inside the service, so components stay unchanged. Where that is impractical, update the hooks or components deliberately.
3. **Authentication.** In `authService.login`, call `tokenStorage.setTokens({ accessToken, refreshToken })` and return `{ user, business, accessToken }` for `authStore.setSession`. If a refresh endpoint is documented, implement it and call `registerRefreshHandler(() => authService.refresh())` at startup. Map the backend's role and permission fields to the keys in `utils/constants.js`, or replace them.
4. **Errors.** Adapt `extractMessage` and `extractFieldErrors` in `errorHandler.js`. Forms already show `fieldErrors` by field name.
5. **Pagination and filtering.** Lists currently load fully and are processed on the client by `useTableState`. If the API paginates on the server, pass the table state (search, filters, sort, page) into the hook's query key and parameters.
6. **Tenant scoping.** Drop the `session.js` filtering. The backend should scope by token, or by a header if the docs say so; add that header in the request interceptor.
7. **Server-side business logic.** Stock validation, invoice numbering, FEFO batch allocation, serial status, and balances for returns and purchase receipts are computed in the mock services and `stockEngine.js`. With a real API these belong to the backend. The frontend keeps only its pre-checks, such as the POS cart stock check and `calculateCart` for display.
8. **Switch over.** Set `VITE_USE_MOCK=false` and `VITE_API_BASE_URL=<server>`. Services that are not yet integrated will fail visibly with `API_NOT_INTEGRATED` rather than silently returning fake data.

Mock mode is all-or-nothing per environment. To migrate gradually, temporarily select the implementation per service, for example `export const xService = api;` for finished modules, while keeping `VITE_USE_MOCK=true`.

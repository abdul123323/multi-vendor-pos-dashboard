/**
 * Real REST implementations for every service (used when VITE_USE_MOCK=false).
 * Each method has the same signature and return shape as its mock counterpart, so
 * pages, hooks and components do not change. The backend wraps every payload in
 * { success, data, meta? }; `unwrap` returns `data`.
 */
import axiosClient from '@/api/axiosClient';

const unwrap = (p) => p.then((r) => r.data.data);
const get = (url, params) => unwrap(axiosClient.get(url, { params: clean(params) }));
const post = (url, body) => unwrap(axiosClient.post(url, body ?? {}));
const put = (url, body) => unwrap(axiosClient.put(url, body ?? {}));
const patch = (url, body) => unwrap(axiosClient.patch(url, body ?? {}));
const del = (url) => unwrap(axiosClient.delete(url));
const clean = (o = {}) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined && v !== null && v !== ''));
const enc = encodeURIComponent;

/** Standard CRUD for a tenant-scoped resource */
const crud = (path) => ({
  list: (params) => get(path, params),
  get: (id) => get(`${path}/${enc(id)}`),
  create: (data) => post(path, data),
  update: (id, data) => put(`${path}/${enc(id)}`, data),
  remove: (id) => del(`${path}/${enc(id)}`),
  bulkRemove: (ids) => post(`${path}/bulk-delete`, { ids }),
  bulkUpdate: (ids, patchBody) => post(`${path}/bulk-update`, { ids, patch: patchBody }),
});

export const realAuthService = {
  login: (creds) => post('/auth/login', creds),
  logout: () => post('/auth/logout').catch(() => true).then(() => true),
  me: () => get('/auth/me'),
  forgotPassword: ({ email }) => post('/auth/forgot-password', { email }),
  resetPassword: ({ token, password }) => post('/auth/reset-password', { token, password }),
  changePassword: async (body) => {
    const res = await post('/auth/change-password', body);
    if (res?.accessToken) (await import('@/api/tokenStorage')).tokenStorage.setTokens({ accessToken: res.accessToken }); // keep this session alive
    return res;
  },
  updateProfile: (data) => put('/auth/profile', { name: data.name, phone: data.phone, avatar: data.avatar }),
};

export const realProductService = crud('/products');
export const realCategoryService = crud('/categories');
export const realBrandService = crud('/brands');
export const realBranchService = crud('/branches');
export const realExpenseService = crud('/expenses');
export const realExpenseCategoryService = crud('/expense-categories');

export const realBarcodeService = {
  lookup: (code) => get(`/products/lookup/${enc(code)}`),
  generateUnique: (prefix = '200') => get('/products/generate-barcode', { prefix }),
};

export const realCustomerService = {
  ...crud('/customers'),
  history: (id) => get(`/customers/${enc(id)}/history`),
  receivePayment: (id, body) => post(`/customers/${enc(id)}/payments`, body),
};
export const realSupplierService = {
  ...crud('/suppliers'),
  history: (id) => get(`/suppliers/${enc(id)}/history`),
  makePayment: (id, body) => post(`/suppliers/${enc(id)}/payments`, body),
};

export const realSalesService = {
  list: (params) => get('/sales', params),
  get: (id) => get(`/sales/${enc(id)}`),
  create: (payload) => post('/sales', payload),
  processReturn: (id, payload) => post(`/sales/${enc(id)}/returns`, payload),
  listReturns: () => get('/sales/returns'),
  updateFulfillment: (id, body) => put(`/sales/${enc(id)}/fulfillment`, body),
  recordPayment: (id, body) => post(`/sales/${enc(id)}/payments`, body),
};

export const realInventoryService = {
  listBatches: () => get('/inventory/batches'),
  listSerials: () => get('/inventory/serials'),
  listMovements: () => get('/inventory/movements'),
  listTransfers: () => get('/inventory/transfers'),
  adjust: (payload) => post('/inventory/adjust', payload),
  writeOffBatch: (id, reason) => post(`/inventory/batches/${enc(id)}/write-off`, { reason }),
  transfer: (payload) => post('/inventory/transfer', payload),
  updateSerial: (id, body) => put(`/inventory/serials/${enc(id)}`, body),
};

export const realPurchaseService = {
  list: () => get('/purchases'),
  get: (id) => get(`/purchases/${enc(id)}`),
  create: (payload) => post('/purchases', payload),
  update: (id, payload) => put(`/purchases/${enc(id)}`, payload),
  receive: (id, payload) => post(`/purchases/${enc(id)}/receive`, payload),
  setStatus: (id, status) => patch(`/purchases/${enc(id)}/status`, { status }),
  recordPayment: (id, body) => post(`/purchases/${enc(id)}/payments`, body),
  remove: (id) => del(`/purchases/${enc(id)}`),
};

export const realEmployeeService = {
  list: () => get('/employees'),
  get: (id) => get(`/employees/${enc(id)}`),
  create: (data) => post('/employees', data),
  update: (id, data) => put(`/employees/${enc(id)}`, data),
  remove: (id) => del(`/employees/${enc(id)}`),
  updatePermissions: (id, permissions) => put(`/employees/${enc(id)}/permissions`, { permissions }),
};

export const realBusinessService = {
  list: () => get('/admin/businesses'),
  get: (id) => get(`/admin/businesses/${enc(id)}`),
  create: (data) => post('/admin/businesses', data),
  update: (id, data) => put(`/admin/businesses/${enc(id)}`, data),
  setStatus: (id, status) => patch(`/admin/businesses/${enc(id)}/status`, { status }),
  remove: (id) => del(`/admin/businesses/${enc(id)}`),
  getPlatformStats: () => get('/admin/businesses/stats'),
  saveBranch: (businessId, data) => (data.id ? put : post)(`/admin/businesses/${enc(businessId)}/branches`, data),
  removeBranch: (branchId) => del(`/admin/branches/${enc(branchId)}`),
  getCurrent: () => get('/business'),
  updateCurrent: (data) => put('/business', data),
};
export const realPlanService = {
  list: () => get('/plans'),
  get: (id) => get(`/plans/${enc(id)}`),
  create: (data) => post('/admin/plans', data),
  update: (id, data) => put(`/admin/plans/${enc(id)}`, data),
  remove: (id) => del(`/admin/plans/${enc(id)}`),
};
export const realSystemService = {
  getSettings: () => get('/admin/system'),
  updateSettings: (data) => put('/admin/system', data),
  resetDemoData: async () => { throw new Error('Demo data reset is only available in mock mode. Run "npm run seed -- --reset" in the backend folder.'); },
};

export const realSettingsService = {
  get: () => get('/settings'),
  update: (section, data) => put(`/settings/${enc(section)}`, data),
};
export const realNotificationService = { list: () => get('/notifications') };
export const realReportService = {
  getDashboard: (params) => get('/reports/dashboard', params),
  getReport: (type, params) => get(`/reports/${enc(type)}`, params),
};

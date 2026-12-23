/**
 * Domain-specific TanStack Query hooks. Pages import from here and never call
 * services directly, so swapping mock → real API requires no UI changes.
 */
import { useQuery } from '@tanstack/react-query';
import { QK, STOCK_KEYS } from './queryKeys';
import { createCrudHooks, useAppMutation } from './useCrud';
import { businessService, planService, systemService } from '@/services/businessService';
import { branchService } from '@/services/branchService';
import { categoryService, brandService } from '@/services/categoryService';
import { productService } from '@/services/productService';
import { inventoryService } from '@/services/inventoryService';
import { salesService } from '@/services/salesService';
import { purchaseService } from '@/services/purchaseService';
import { customerService } from '@/services/customerService';
import { supplierService } from '@/services/supplierService';
import { expenseService, expenseCategoryService } from '@/services/expenseService';
import { employeeService } from '@/services/employeeService';
import { reportService } from '@/services/reportService';
import { settingsService } from '@/services/settingsService';
import { notificationService } from '@/services/notificationService';
import { barcodeService } from '@/services/barcodeService';

// ---- Standard CRUD hook sets ------------------------------------------------
export const businessHooks = createCrudHooks(QK.businesses, businessService, { label: 'Business', related: [QK.platformStats] });
export const planHooks = createCrudHooks(QK.plans, planService, { label: 'Plan', related: [QK.platformStats] });
export const branchHooks = createCrudHooks(QK.branches, branchService, { label: 'Branch' });
export const categoryHooks = createCrudHooks(QK.categories, categoryService, { label: 'Category' });
export const brandHooks = createCrudHooks(QK.brands, brandService, { label: 'Brand' });
export const productHooks = createCrudHooks(QK.products, productService, { label: 'Product', related: STOCK_KEYS });
export const customerHooks = createCrudHooks(QK.customers, customerService, { label: 'Customer' });
export const supplierHooks = createCrudHooks(QK.suppliers, supplierService, { label: 'Supplier' });
export const expenseHooks = createCrudHooks(QK.expenses, expenseService, { label: 'Expense', related: [QK.reports] });
export const expenseCategoryHooks = createCrudHooks(QK.expenseCategories, expenseCategoryService, { label: 'Expense category' });
export const employeeHooks = createCrudHooks(QK.employees, employeeService, { label: 'Employee' });

// ---- Super admin ------------------------------------------------------------
export const usePlatformStats = () => useQuery({ queryKey: [QK.platformStats], queryFn: businessService.getPlatformStats });
export const useSetBusinessStatus = () =>
  useAppMutation(({ id, status }) => businessService.setStatus(id, status), {
    invalidate: [QK.businesses, QK.platformStats, QK.notifications],
    success: (_d, v) => `Business ${v.status === 'active' ? 'activated' : 'deactivated'}`,
  });
export const useSaveBusinessBranch = (opts) =>
  useAppMutation(({ businessId, data }) => businessService.saveBranch(businessId, data), { invalidate: [QK.businesses, QK.platformStats, QK.branches], success: 'Branch saved', ...opts });
export const useRemoveBusinessBranch = () => useAppMutation((id) => businessService.removeBranch(id), { invalidate: [QK.businesses, QK.platformStats, QK.branches], success: 'Branch deleted' });
export const useSystemSettings =() => useQuery({ queryKey: [QK.systemSettings], queryFn: systemService.getSettings });
export const useUpdateSystemSettings = () => useAppMutation(systemService.updateSettings, { invalidate: [QK.systemSettings], success: 'System settings saved' });

// ---- Business profile & settings -------------------------------------------
export const useCurrentBusiness = () => useQuery({ queryKey: [QK.currentBusiness], queryFn: businessService.getCurrent });
export const useUpdateCurrentBusiness = (opts) => useAppMutation(businessService.updateCurrent, { invalidate: [QK.currentBusiness, QK.businesses], success: 'Business profile saved', ...opts });
export const useSettings = () => useQuery({ queryKey: [QK.settings], queryFn: settingsService.get, staleTime: 60_000 });
export const useUpdateSettings = () => useAppMutation(({ section, data }) => settingsService.update(section, data), { invalidate: [QK.settings, QK.notifications], success: 'Settings saved' });

// ---- Inventory --------------------------------------------------------------
export const useBatches = () => useQuery({ queryKey: [QK.batches], queryFn: inventoryService.listBatches });
export const useSerials = () => useQuery({ queryKey: [QK.serials], queryFn: inventoryService.listSerials });
export const useMovements = () => useQuery({ queryKey: [QK.movements], queryFn: inventoryService.listMovements });
export const useTransfers = () => useQuery({ queryKey: [QK.transfers], queryFn: inventoryService.listTransfers });
export const useAdjustStock = (opts) => useAppMutation(inventoryService.adjust, { invalidate: STOCK_KEYS, success: 'Stock updated', ...opts });
export const useTransferStock = (opts) => useAppMutation(inventoryService.transfer, { invalidate: STOCK_KEYS, success: (d) => `Transfer ${d.reference} completed`, ...opts });
export const useWriteOffBatch = () => useAppMutation(({ id, reason }) => inventoryService.writeOffBatch(id, reason), { invalidate: STOCK_KEYS, success: 'Batch written off' });
export const useUpdateSerial = () => useAppMutation(({ id, data }) => inventoryService.updateSerial(id, data), { invalidate: [QK.serials], success: 'Serial updated' });

// ---- Sales ------------------------------------------------------------------
export const useSales = () => useQuery({ queryKey: [QK.sales, 'list'], queryFn: salesService.list });
export const useSale = (id) => useQuery({ queryKey: [QK.sales, 'detail', id], queryFn: () => salesService.get(id), enabled: !!id });
export const useReturns = () => useQuery({ queryKey: [QK.returns], queryFn: salesService.listReturns });
const SALE_KEYS = [QK.sales, QK.returns, QK.customers, QK.history, ...STOCK_KEYS];
export const useCreateSale = (opts) => useAppMutation(salesService.create, { invalidate: SALE_KEYS, ...opts });
export const useProcessReturn = (opts) => useAppMutation(({ saleId, data }) => salesService.processReturn(saleId, data), { invalidate: SALE_KEYS, success: (d) => `Return ${d.returnNo} processed`, ...opts });
export const useUpdateFulfillment = () => useAppMutation(({ id, data }) => salesService.updateFulfillment(id, data), { invalidate: [QK.sales], success: 'Fulfilment updated' });
export const useRecordSalePayment = (opts) => useAppMutation(({ id, data }) => salesService.recordPayment(id, data), { invalidate: [QK.sales, QK.customers, QK.history, QK.reports], success: 'Payment recorded', ...opts });

// ---- Purchases --------------------------------------------------------------
export const usePurchases = () => useQuery({ queryKey: [QK.purchases, 'list'], queryFn: purchaseService.list });
export const usePurchase = (id) => useQuery({ queryKey: [QK.purchases, 'detail', id], queryFn: () => purchaseService.get(id), enabled: !!id });
const PO_KEYS = [QK.purchases, QK.suppliers, QK.history, ...STOCK_KEYS];
export const useCreatePurchase = (opts) => useAppMutation(purchaseService.create, { invalidate: PO_KEYS, success: (d) => `Purchase ${d.poNumber} created`, ...opts });
export const useUpdatePurchase = (opts) => useAppMutation(({ id, data }) => purchaseService.update(id, data), { invalidate: PO_KEYS, success: 'Purchase updated', ...opts });
export const useReceivePurchase = (opts) => useAppMutation(({ id, data }) => purchaseService.receive(id, data), { invalidate: PO_KEYS, success: 'Stock received into inventory', ...opts });
export const useSetPurchaseStatus = () => useAppMutation(({ id, status }) => purchaseService.setStatus(id, status), { invalidate: PO_KEYS, success: (_d, v) => `Purchase marked ${v.status}` });
export const usePurchasePayment = (opts) => useAppMutation(({ id, data }) => purchaseService.recordPayment(id, data), { invalidate: PO_KEYS, success: 'Payment recorded', ...opts });
export const useRemovePurchase = (opts) => useAppMutation(purchaseService.remove, { invalidate: PO_KEYS, success: 'Purchase deleted', ...opts });

// ---- Parties ----------------------------------------------------------------
export const useCustomerHistory = (id) => useQuery({ queryKey: [QK.history, 'customer', id], queryFn: () => customerService.history(id), enabled: !!id });
export const useSupplierHistory = (id) => useQuery({ queryKey: [QK.history, 'supplier', id], queryFn: () => supplierService.history(id), enabled: !!id });
export const useCustomerPayment = (opts) => useAppMutation(({ id, data }) => customerService.receivePayment(id, data), { invalidate: [QK.customers, QK.history], success: 'Payment received', ...opts });
export const useSupplierPayment = (opts) => useAppMutation(({ id, data }) => supplierService.makePayment(id, data), { invalidate: [QK.suppliers, QK.history], success: 'Payment recorded', ...opts });
export const useUpdatePermissions = () => useAppMutation(({ id, permissions }) => employeeService.updatePermissions(id, permissions), { invalidate: [QK.employees], success: 'Permissions updated' });

// ---- Barcodes ---------------------------------------------------------------
export const useGenerateBarcode = () => useAppMutation((prefix) => barcodeService.generateUnique(prefix));
export const useBarcodeLookup = () => useAppMutation((code) => barcodeService.lookup(code));

// ---- Reports & notifications -----------------------------------------------
export const useDashboard = (params) => useQuery({ queryKey: [QK.dashboard, params], queryFn: () => reportService.getDashboard(params), placeholderData: (prev) => prev });
export const useReport = (type, params) => useQuery({ queryKey: [QK.reports, type, params], queryFn: () => reportService.getReport(type, params), placeholderData: (prev) => prev });
export const useNotifications = () => useQuery({ queryKey: [QK.notifications], queryFn: notificationService.list, refetchInterval: 60_000, meta: { silent: true } });

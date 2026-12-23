import { Router } from 'express';
import { protect, requirePermission as need, requireTenant, superAdminOnly } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { mountCrud } from '../controllers/crudFactory.js';
import * as E from '../controllers/entities.js';
import * as P from '../controllers/productController.js';
import * as O from '../controllers/operations.js';
import * as H from '../controllers/people.js';
import { productRules } from '../validators/product.js';
import * as V from '../validators/ops.js';
import authRoutes from './auth.js';

const api = Router();
api.use('/auth', authRoutes);

// everything below needs a signed-in user
api.use(protect);

// ---- platform (super admin only) ----
const admin = Router();
admin.use(superAdminOnly);
admin.get('/businesses/stats', H.businesses.stats);
admin.get('/businesses', H.businesses.list);
admin.post('/businesses', V.businessRules(true), validate, H.businesses.create);
admin.get('/businesses/:id', H.businesses.get);
admin.put('/businesses/:id', V.businessRules(false), validate, H.businesses.update);
admin.patch('/businesses/:id/status', H.businesses.setStatus);
admin.delete('/businesses/:id', H.businesses.remove);
admin.post('/businesses/:id/branches', H.businesses.saveBranch);
admin.put('/businesses/:id/branches', H.businesses.saveBranch);
admin.delete('/businesses/:id/branches/:branchId', H.businesses.removeBranch);
admin.delete('/branches/:branchId', H.businesses.removeBranch);
admin.get('/system', H.system.get);
admin.put('/system', H.system.update);
admin.post('/plans', E.plans.create);
admin.put('/plans/:id', E.plans.update);
admin.delete('/plans/:id', E.plans.remove);
api.use('/admin', admin);
api.get('/plans', E.plans.list);
api.get('/plans/:id', E.plans.get);
api.get('/notifications', H.notifications);

// ---- tenant data ----
const t = Router();
t.use(requireTenant);

t.get('/business', need('dashboard.view', 'pos.use', 'settings.manage', 'products.view'), H.currentBusiness.get);
t.put('/business', need('settings.manage'), H.currentBusiness.update);
t.get('/settings', O.settingsCtl.get);
t.put('/settings/:section', need('settings.manage'), O.settingsCtl.update);

t.get('/reports/dashboard', need('dashboard.view', 'reports.view'), O.reportCtl.dashboard);
t.get('/reports/:type', need('reports.view'), O.reportCtl.report);

// catalogue
const pv = need('products.view', 'pos.use');
const pm = need('products.manage');
t.get('/products/lookup/:code', pv, P.lookup);
t.get('/products/generate-barcode', need('barcode.manage', 'products.manage'), P.generateBarcode);
t.post('/products/bulk-delete', pm, P.bulkRemove);
t.post('/products/bulk-update', pm, P.bulkUpdate);
t.get('/products', pv, P.list);
t.get('/products/:id', pv, P.get);
t.post('/products', pm, productRules(false), validate, P.create);
t.put('/products/:id', pm, productRules(true), validate, P.update);
t.delete('/products/:id', pm, P.remove);

const mount = (path, ctl, read, write) => { const r = Router(); mountCrud(r, ctl, { read, write }); t.use(path, r); };
mount('/categories', E.categories, [pv], [pm]);
mount('/brands', E.brands, [pv], [pm]);
mount('/branches', E.branches, [], [need('branches.manage')]);

// parties
const cust = Router();
cust.get('/:id/history', need('customers.manage', 'sales.view'), O.partyCtl.customerHistory);
cust.post('/:id/payments', need('customers.manage'), V.partyPaymentRules, validate, O.partyCtl.receivePayment);
mountCrud(cust, E.customers, { read: [need('customers.manage', 'pos.use', 'sales.view')], write: [need('customers.manage')] });
t.use('/customers', cust);
const sup = Router();
sup.get('/:id/history', need('suppliers.manage', 'purchases.view'), O.partyCtl.supplierHistory);
sup.post('/:id/payments', need('suppliers.manage'), V.partyPaymentRules, validate, O.partyCtl.makePayment);
mountCrud(sup, E.suppliers, { read: [need('suppliers.manage', 'purchases.view', 'purchases.manage')], write: [need('suppliers.manage')] });
t.use('/suppliers', sup);
mount('/expense-categories', E.expenseCategories, [need('expenses.manage', 'reports.view')], [need('expenses.manage')]);
mount('/expenses', E.expenses, [need('expenses.manage', 'reports.view')], [need('expenses.manage')]);

// sales
t.get('/sales/returns', need('sales.view'), O.salesCtl.listReturns);
t.get('/sales', need('sales.view', 'pos.use'), O.salesCtl.list);
t.post('/sales', need('pos.use'), V.saleRules, validate, O.salesCtl.create);
t.get('/sales/:id', need('sales.view', 'pos.use'), O.salesCtl.get);
t.post('/sales/:id/returns', need('sales.refund'), V.returnRules, validate, O.salesCtl.processReturn);
t.put('/sales/:id/fulfillment', need('sales.view', 'pos.use'), O.salesCtl.updateFulfillment);
t.post('/sales/:id/payments', need('pos.use', 'customers.manage'), V.paymentRules, validate, O.salesCtl.recordPayment);

// inventory
const iv = need('inventory.view', 'pos.use');
const im = need('inventory.manage');
t.get('/inventory/batches', need('inventory.view'), O.inventoryCtl.listBatches);
t.get('/inventory/serials', iv, O.inventoryCtl.listSerials);
t.get('/inventory/movements', need('inventory.view'), O.inventoryCtl.listMovements);
t.get('/inventory/transfers', need('inventory.view'), O.inventoryCtl.listTransfers);
t.post('/inventory/adjust', im, V.adjustRules, validate, O.inventoryCtl.adjust);
t.post('/inventory/transfer', im, V.transferRules, validate, O.inventoryCtl.transfer);
t.post('/inventory/batches/:id/write-off', im, O.inventoryCtl.writeOffBatch);
t.put('/inventory/serials/:id', im, O.inventoryCtl.updateSerial);

// purchases
const pur = need('purchases.view', 'purchases.manage');
const purM = need('purchases.manage');
t.get('/purchases', pur, O.purchaseCtl.list);
t.get('/purchases/:id', pur, O.purchaseCtl.get);
t.post('/purchases', purM, V.purchaseRules, validate, O.purchaseCtl.create);
t.put('/purchases/:id', purM, V.purchaseRules, validate, O.purchaseCtl.update);
t.post('/purchases/:id/receive', purM, V.receiveRules, validate, O.purchaseCtl.receive);
t.patch('/purchases/:id/status', purM, V.purchaseStatusRules, validate, O.purchaseCtl.setStatus);
t.post('/purchases/:id/payments', purM, V.partyPaymentRules, validate, O.purchaseCtl.recordPayment);
t.delete('/purchases/:id', purM, O.purchaseCtl.remove);

// employees
const em = need('employees.manage');
t.get('/employees', em, H.employees.list);
t.get('/employees/:id', em, H.employees.get);
t.post('/employees', em, V.employeeCreateRules, validate, H.employees.create);
t.put('/employees/:id', em, V.employeeUpdateRules, validate, H.employees.update);
t.put('/employees/:id/permissions', em, H.employees.updatePermissions);
t.delete('/employees/:id', em, H.employees.remove);

api.use(t);
export default api;

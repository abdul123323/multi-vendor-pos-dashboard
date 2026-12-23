import { lazy } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { AuthLayout, BusinessLayout, PosLayout, SuperAdminLayout } from '@/layouts/AppLayouts';
import { GuestRoute, HomeRedirect, ProtectedRoute, RequirePerm } from './guards';
import { NotFoundPage } from '@/features/auth/StatusPages';

const L = (fn) => lazy(fn);

// Auth
const LoginPage = L(() => import('@/features/auth/LoginPage'));
const ForgotPasswordPage = L(() => import('@/features/auth/ForgotPasswordPage'));
const ResetPasswordPage = L(() => import('@/features/auth/ResetPasswordPage'));
const ProfilePage = L(() => import('@/features/auth/ProfilePage'));
// Super admin
const AdminDashboard = L(() => import('@/features/super-admin/AdminDashboard'));
const SubscriptionsPage = L(() => import('@/features/super-admin/SubscriptionsPage'));
const SystemSettingsPage = L(() => import('@/features/super-admin/SystemSettingsPage'));
const BusinessListPage = L(() => import('@/features/businesses/BusinessListPage'));
const BusinessFormPage = L(() => import('@/features/businesses/BusinessFormPage'));
const BusinessDetailsPage = L(() => import('@/features/businesses/BusinessDetailsPage'));
// Business
const DashboardPage = L(() => import('@/features/dashboard/DashboardPage'));
const ProductListPage = L(() => import('@/features/products/ProductListPage'));
const ProductFormPage = L(() => import('@/features/products/ProductFormPage'));
const ProductDetailsPage = L(() => import('@/features/products/ProductDetailsPage'));
const CategoriesPage = L(() => import('@/features/categories/CategoriesPage'));
const BrandsPage = L(() => import('@/features/brands/BrandsPage'));
const BarcodePage = L(() => import('@/features/barcode/BarcodePage'));
const InventoryPage = L(() => import('@/features/inventory/InventoryPage'));
const SalesListPage = L(() => import('@/features/sales/SalesListPage'));
const SaleDetailsPage = L(() => import('@/features/sales/SaleDetailsPage'));
const ReturnsPage = L(() => import('@/features/sales/ReturnsPage'));
const PurchaseListPage = L(() => import('@/features/purchases/PurchaseListPage'));
const PurchaseFormPage = L(() => import('@/features/purchases/PurchaseFormPage'));
const PurchaseDetailsPage = L(() => import('@/features/purchases/PurchaseDetailsPage'));
const SuppliersPage = L(() => import('@/features/suppliers/SuppliersPage'));
const SupplierDetailsPage = L(() => import('@/features/suppliers/SupplierDetailsPage'));
const CustomersPage = L(() => import('@/features/customers/CustomersPage'));
const CustomerDetailsPage = L(() => import('@/features/customers/CustomerDetailsPage'));
const ExpensesPage = L(() => import('@/features/expenses/ExpensesPage'));
const EmployeesPage = L(() => import('@/features/employees/EmployeesPage'));
const EmployeeDetailsPage = L(() => import('@/features/employees/EmployeeDetailsPage'));
const BranchesPage = L(() => import('@/features/branches/BranchesPage'));
const ReportsPage = L(() => import('@/features/reports/ReportsPage'));
const SettingsPage = L(() => import('@/features/settings/SettingsPage'));
const PosPage = L(() => import('@/features/pos/PosPage'));

const P = (perm, el) => <RequirePerm perm={perm}>{el}</RequirePerm>;

const router = createBrowserRouter([
  { path: '/', element: <HomeRedirect /> },
  {
    element: <GuestRoute />,
    children: [
      {
        element: <AuthLayout />,
        children: [
          { path: '/login', element: <LoginPage /> },
          { path: '/forgot-password', element: <ForgotPasswordPage /> },
          { path: '/reset-password', element: <ResetPasswordPage /> },
        ],
      },
    ],
  },
  {
    path: '/admin',
    element: (
      <ProtectedRoute roles={['super_admin']}>
        <SuperAdminLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: <AdminDashboard /> },
      { path: 'businesses', element: <BusinessListPage /> },
      { path: 'businesses/new', element: <BusinessFormPage /> },
      { path: 'businesses/:id', element: <BusinessDetailsPage /> },
      { path: 'businesses/:id/edit', element: <BusinessFormPage /> },
      { path: 'subscriptions', element: <SubscriptionsPage /> },
      { path: 'settings', element: <SystemSettingsPage /> },
      { path: 'profile', element: <ProfilePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/app',
    element: (
      <ProtectedRoute area="business">
        <BusinessLayout />
      </ProtectedRoute>
    ),
    children: [
      { index: true, element: P('dashboard.view', <DashboardPage />) },
      { path: 'products', element: P('products.view', <ProductListPage />) },
      { path: 'products/new', element: P('products.manage', <ProductFormPage />) },
      { path: 'products/:id', element: P('products.view', <ProductDetailsPage />) },
      { path: 'products/:id/edit', element: P('products.manage', <ProductFormPage />) },
      { path: 'categories', element: P('products.manage', <CategoriesPage />) },
      { path: 'brands', element: P('products.manage', <BrandsPage />) },
      { path: 'barcodes', element: P('barcode.manage', <BarcodePage />) },
      { path: 'inventory', element: P('inventory.view', <InventoryPage />) },
      { path: 'sales', element: P('sales.view', <SalesListPage />) },
      { path: 'sales/:id', element: P('sales.view', <SaleDetailsPage />) },
      { path: 'returns', element: P('sales.view', <ReturnsPage />) },
      { path: 'purchases', element: P('purchases.view', <PurchaseListPage />) },
      { path: 'purchases/new', element: P('purchases.manage', <PurchaseFormPage />) },
      { path: 'purchases/:id', element: P('purchases.view', <PurchaseDetailsPage />) },
      { path: 'purchases/:id/edit', element: P('purchases.manage', <PurchaseFormPage />) },
      { path: 'suppliers', element: P('suppliers.manage', <SuppliersPage />) },
      { path: 'suppliers/:id', element: P('suppliers.manage', <SupplierDetailsPage />) },
      { path: 'customers', element: P('customers.manage', <CustomersPage />) },
      { path: 'customers/:id', element: P('customers.manage', <CustomerDetailsPage />) },
      { path: 'expenses', element: P('expenses.manage', <ExpensesPage />) },
      { path: 'employees', element: P('employees.manage', <EmployeesPage />) },
      { path: 'employees/:id', element: P('employees.manage', <EmployeeDetailsPage />) },
      { path: 'branches', element: P('branches.manage', <BranchesPage />) },
      { path: 'reports', element: P('reports.view', <ReportsPage />) },
      { path: 'settings', element: P('settings.manage', <SettingsPage />) },
      { path: 'profile', element: <ProfilePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  {
    path: '/pos',
    element: (
      <ProtectedRoute area="business" perm="pos.use">
        <PosLayout />
      </ProtectedRoute>
    ),
    children: [{ index: true, element: <PosPage /> }],
  },
  { path: '*', element: <NotFoundPage /> },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}

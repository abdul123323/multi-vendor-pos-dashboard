import {
  LayoutDashboard, Building2, CreditCard, Settings, Package, Tags, Award, Barcode, Boxes, ShoppingCart,
  Receipt, Undo2, Truck, Users, Contact, Wallet, UserCog, BarChart3, Store, MonitorSmartphone,
} from 'lucide-react';

/** Super Admin sidebar */
export const adminNav = [
  {
    section: 'Platform',
    items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/businesses', label: 'Businesses', icon: Building2 },
      { to: '/admin/subscriptions', label: 'Subscriptions', icon: CreditCard },
      { to: '/admin/settings', label: 'System Settings', icon: Settings },
    ],
  },
];

/** Business sidebar. `perm` controls role-based visibility. */
export const businessNav = [
  {
    section: 'Overview',
    items: [
      { to: '/app', label: 'Dashboard', icon: LayoutDashboard, perm: 'dashboard.view', end: true },
      { to: '/pos', label: 'POS Terminal', icon: MonitorSmartphone, perm: 'pos.use', highlight: true },
    ],
  },
  {
    section: 'Catalog',
    items: [
      { to: '/app/products', label: 'Products', icon: Package, perm: 'products.view' },
      { to: '/app/categories', label: 'Categories', icon: Tags, perm: 'products.manage' },
      { to: '/app/brands', label: 'Brands', icon: Award, perm: 'products.manage' },
      { to: '/app/barcodes', label: 'Barcodes', icon: Barcode, perm: 'barcode.manage' },
    ],
  },
  {
    section: 'Operations',
    items: [
      { to: '/app/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory.view' },
      { to: '/app/sales', label: 'Sales', icon: Receipt, perm: 'sales.view' },
      { to: '/app/returns', label: 'Returns & Refunds', icon: Undo2, perm: 'sales.view' },
      { to: '/app/purchases', label: 'Purchases', icon: ShoppingCart, perm: 'purchases.view' },
    ],
  },
  {
    section: 'Contacts',
    items: [
      { to: '/app/customers', label: 'Customers', icon: Contact, perm: 'customers.manage' },
      { to: '/app/suppliers', label: 'Suppliers', icon: Truck, perm: 'suppliers.manage' },
    ],
  },
  {
    section: 'Management',
    items: [
      { to: '/app/expenses', label: 'Expenses', icon: Wallet, perm: 'expenses.manage' },
      { to: '/app/employees', label: 'Employees', icon: UserCog, perm: 'employees.manage' },
      { to: '/app/branches', label: 'Branches', icon: Store, perm: 'branches.manage' },
      { to: '/app/reports', label: 'Reports', icon: BarChart3, perm: 'reports.view' },
      { to: '/app/settings', label: 'Settings', icon: Settings, perm: 'settings.manage' },
    ],
  },
];

export const ICONS = { Users };

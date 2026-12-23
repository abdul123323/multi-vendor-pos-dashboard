/**
 * Demo user accounts. Passwords are plain text because this is mock data only;
 * the real authentication will be handled by the backend.
 */
const u = (id, businessId, branchId, name, email, role, phone, status = 'active', extra = {}) => ({
  id, businessId, branchId, name, email, password: 'demo123', role, phone, status,
  permissions: null, avatar: '', joinedAt: '2025-07-01T00:00:00Z', ...extra,
});

export const users = [
  { ...u('usr_super', null, null, 'Alex Morgan', 'superadmin@retailpro.io', 'super_admin', '+1 800 555 0100'), password: 'admin123' },

  u('usr_tz_owner', 'biz_techzone', null, 'Daniel Carter', 'owner@techzone.com', 'business_owner', '+1 415 555 0101'),
  u('usr_tz_mgr', 'biz_techzone', 'br_tz_dt', 'Laura Chen', 'manager@techzone.com', 'branch_manager', '+1 415 555 0102'),
  u('usr_tz_inv', 'biz_techzone', 'br_tz_dt', 'Marcus Reed', 'inventory@techzone.com', 'inventory_manager', '+1 415 555 0103'),
  u('usr_tz_cash', 'biz_techzone', 'br_tz_dt', 'Emily Davis', 'cashier@techzone.com', 'cashier', '+1 415 555 0104'),
  u('usr_tz_acc', 'biz_techzone', null, 'Robert Singh', 'accountant@techzone.com', 'accountant', '+1 415 555 0105'),
  u('usr_tz_cash2', 'biz_techzone', 'br_tz_mall', 'Kevin Brooks', 'kevin@techzone.com', 'branch_manager', '+1 415 555 0177'),
  u('usr_tz_cash3', 'biz_techzone', 'br_tz_air', 'Priya Nair', 'priya@techzone.com', 'cashier', '+1 650 555 0110', 'inactive'),

  u('usr_fm_owner', 'biz_freshmart', null, 'Ayesha Raza', 'owner@freshmart.pk', 'business_owner', '+92 300 111 2233'),
  u('usr_fm_mgr', 'biz_freshmart', 'br_fm_gul', 'Usman Tariq', 'manager@freshmart.pk', 'branch_manager', '+92 300 222 3344'),
  u('usr_fm_cash', 'biz_freshmart', 'br_fm_gul', 'Sana Iqbal', 'cashier@freshmart.pk', 'cashier', '+92 300 333 4455'),
  u('usr_fm_inv', 'biz_freshmart', 'br_fm_dha', 'Hira Malik', 'inventory@freshmart.pk', 'inventory_manager', '+92 300 444 5566'),

  u('usr_hs_owner', 'biz_homestyle', null, 'Michael Okafor', 'owner@homestyle.com', 'business_owner', '+1 312 555 0101'),
  u('usr_hs_cash', 'biz_homestyle', 'br_hs_main', 'Grace Kim', 'cashier@homestyle.com', 'cashier', '+1 312 555 0102'),

  u('usr_um_owner', 'biz_urbanmart', null, 'Sophie Laurent', 'owner@urbanmart.co.uk', 'business_owner', '+44 7700 900123'),
];

/** Shown on the login page for quick access */
export const demoAccounts = [
  { label: 'Super Admin', email: 'superadmin@retailpro.io', password: 'admin123' },
  { label: 'Owner · Electronics', email: 'owner@techzone.com', password: 'demo123' },
  { label: 'Owner · Grocery', email: 'owner@freshmart.pk', password: 'demo123' },
  { label: 'Owner · Appliances', email: 'owner@homestyle.com', password: 'demo123' },
  { label: 'Branch Manager', email: 'manager@techzone.com', password: 'demo123' },
  { label: 'Inventory Manager', email: 'inventory@techzone.com', password: 'demo123' },
  { label: 'Cashier', email: 'cashier@techzone.com', password: 'demo123' },
  { label: 'Accountant', email: 'accountant@techzone.com', password: 'demo123' },
];

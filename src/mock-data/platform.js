/** Platform-level seed data: subscription plans, businesses, branches, system settings */

export const plans = [
  { id: 'plan_starter', name: 'Starter', price: 29, interval: 'month', maxBranches: 1, maxUsers: 5, maxProducts: 500, status: 'active', features: ['1 branch', '5 users', 'POS & inventory', 'Basic reports', 'Email support'] },
  { id: 'plan_growth', name: 'Growth', price: 79, interval: 'month', maxBranches: 3, maxUsers: 20, maxProducts: 5000, status: 'active', features: ['3 branches', '20 users', 'Barcode labels', 'Advanced reports', 'Stock transfers', 'Priority support'] },
  { id: 'plan_enterprise', name: 'Enterprise', price: 199, interval: 'month', maxBranches: 25, maxUsers: 250, maxProducts: 100000, status: 'active', features: ['25 branches', '250 users', 'Serial & batch tracking', 'Custom roles', 'Dedicated manager', 'SLA'] },
];

const addr = (street, city, state, country, zip) => ({ street, city, state, country, zip });

export const businesses = [
  {
    id: 'biz_techzone', name: 'TechZone Electronics', type: 'electronics', ownerName: 'Daniel Carter',
    email: 'hello@techzone.com', phone: '+1 415 555 0142', website: 'techzone.com', logo: '',
    taxNumber: 'US-94-2283711', taxName: 'Sales Tax', taxRate: 8, currency: 'USD',
    address: addr('248 Market Street', 'San Francisco', 'CA', 'United States', '94105'),
    status: 'active', planId: 'plan_enterprise', subscriptionStatus: 'active', createdAt: '2025-03-14T10:00:00Z', renewsAt: '2027-03-14T00:00:00Z',
  },
  {
    id: 'biz_freshmart', name: 'FreshMart Grocers', type: 'grocery', ownerName: 'Ayesha Raza',
    email: 'contact@freshmart.pk', phone: '+92 42 3571 2200', website: 'freshmart.pk', logo: '',
    taxNumber: 'NTN-7734521-8', taxName: 'GST', taxRate: 5, currency: 'PKR',
    address: addr('12-B Main Boulevard, Gulberg III', 'Lahore', 'Punjab', 'Pakistan', '54660'),
    status: 'active', planId: 'plan_growth', subscriptionStatus: 'active', createdAt: '2025-06-02T09:30:00Z', renewsAt: '2027-01-02T00:00:00Z',
  },
  {
    id: 'biz_homestyle', name: 'HomeStyle Appliances', type: 'appliances', ownerName: 'Michael Okafor',
    email: 'sales@homestyle.com', phone: '+1 312 555 0199', website: 'homestyle.com', logo: '',
    taxNumber: 'US-36-5510298', taxName: 'Sales Tax', taxRate: 6.25, currency: 'USD',
    address: addr('901 W Randolph St', 'Chicago', 'IL', 'United States', '60607'),
    status: 'active', planId: 'plan_growth', subscriptionStatus: 'active', createdAt: '2025-08-21T12:00:00Z', renewsAt: '2026-12-21T00:00:00Z',
  },
  {
    id: 'biz_urbanmart', name: 'UrbanMart General Store', type: 'general', ownerName: 'Sophie Laurent',
    email: 'info@urbanmart.co.uk', phone: '+44 20 7946 0321', website: 'urbanmart.co.uk', logo: '',
    taxNumber: 'GB-284 7712 09', taxName: 'VAT', taxRate: 20, currency: 'GBP',
    address: addr('77 Camden High Street', 'London', 'Greater London', 'United Kingdom', 'NW1 7JL'),
    status: 'active', planId: 'plan_starter', subscriptionStatus: 'trial', createdAt: '2026-10-05T08:00:00Z', renewsAt: '2026-12-19T00:00:00Z',
  },
  {
    id: 'biz_quickstop', name: 'QuickStop Mini Mart', type: 'grocery', ownerName: 'Omar Haddad',
    email: 'owner@quickstop.ae', phone: '+971 4 555 8120', website: '', logo: '',
    taxNumber: 'TRN-100392847500003', taxName: 'VAT', taxRate: 5, currency: 'AED',
    address: addr('Al Wasl Road, Jumeirah 1', 'Dubai', 'Dubai', 'United Arab Emirates', '00000'),
    status: 'inactive', planId: 'plan_starter', subscriptionStatus: 'expired', createdAt: '2025-11-11T08:00:00Z', renewsAt: '2026-05-11T00:00:00Z',
  },
];

const br = (id, businessId, name, code, city, phone, manager, isMain = false, status = 'active') => ({
  id, businessId, name, code, address: city, phone, manager, isMain, status, createdAt: '2025-06-01T00:00:00Z',
});

export const branches = [
  br('br_tz_dt', 'biz_techzone', 'Downtown Flagship', 'TZ-01', '248 Market St, San Francisco', '+1 415 555 0142', 'Laura Chen', true),
  br('br_tz_mall', 'biz_techzone', 'Westfield Mall', 'TZ-02', '865 Market St, San Francisco', '+1 415 555 0177', 'Kevin Brooks'),
  br('br_tz_air', 'biz_techzone', 'SFO Airport Kiosk', 'TZ-03', 'Terminal 2, SFO', '+1 650 555 0110', 'Priya Nair'),
  br('br_fm_gul', 'biz_freshmart', 'Gulberg', 'FM-01', 'Main Boulevard, Gulberg III, Lahore', '+92 42 3571 2200', 'Usman Tariq', true),
  br('br_fm_dha', 'biz_freshmart', 'DHA Phase 5', 'FM-02', 'Block C, DHA Phase 5, Lahore', '+92 42 3718 4400', 'Hira Malik'),
  br('br_fm_jt', 'biz_freshmart', 'Johar Town', 'FM-03', 'Block G1, Johar Town, Lahore', '+92 42 3529 9100', 'Bilal Ahmed'),
  br('br_hs_main', 'biz_homestyle', 'West Loop Showroom', 'HS-01', '901 W Randolph St, Chicago', '+1 312 555 0199', 'Grace Kim', true),
  br('br_hs_oak', 'biz_homestyle', 'Oak Brook Warehouse', 'HS-02', '2100 Spring Rd, Oak Brook', '+1 630 555 0133', 'Tom Walsh'),
  br('br_um_cam', 'biz_urbanmart', 'Camden', 'UM-01', '77 Camden High St, London', '+44 20 7946 0321', 'Sophie Laurent', true),
  br('br_qs_jum', 'biz_quickstop', 'Jumeirah', 'QS-01', 'Al Wasl Road, Dubai', '+971 4 555 8120', 'Omar Haddad', true, 'inactive'),
];

export const systemSettings = {
  id: 'system',
  platformName: 'RetailPro POS',
  supportEmail: 'support@retailpro.io',
  defaultCurrency: 'USD',
  defaultPlanId: 'plan_starter',
  trialDays: 14,
  allowSelfRegistration: false,
  maintenanceMode: false,
  passwordMinLength: 8,
  sessionTimeoutMinutes: 60,
  twoFactorRequired: false,
};

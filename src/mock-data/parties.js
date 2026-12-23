/** Customers, suppliers and expense categories per business */

const c = (id, businessId, name, phone, email, address, balance = 0) => ({
  id, businessId, name, phone, email, address, balance, totalSpent: 0, notes: '',
  status: 'active', createdAt: '2025-09-01T00:00:00Z',
});

export const customers = [
  c('cus_tz_1', 'biz_techzone', 'James Wilson', '+1 415 555 2001', 'james.wilson@mail.com', '1200 Pine St, San Francisco'),
  c('cus_tz_2', 'biz_techzone', 'Olivia Martinez', '+1 415 555 2002', 'olivia.m@mail.com', '455 Hayes St, San Francisco', 249),
  c('cus_tz_3', 'biz_techzone', 'Noah Thompson', '+1 415 555 2003', 'noah.t@mail.com', '88 King St, San Francisco'),
  c('cus_tz_4', 'biz_techzone', 'Ava Patel', '+1 415 555 2004', 'ava.patel@mail.com', '2100 Fillmore St, San Francisco'),
  c('cus_tz_5', 'biz_techzone', 'Liam Johnson', '+1 415 555 2005', 'liam.j@mail.com', '670 Valencia St, San Francisco', 120),
  c('cus_tz_6', 'biz_techzone', 'Bayview Tech Solutions LLC', '+1 415 555 2006', 'procurement@bayviewtech.com', '3 Embarcadero Ctr, San Francisco', 1850),
  c('cus_tz_7', 'biz_techzone', 'Mia Rodriguez', '+1 415 555 2007', 'mia.r@mail.com', '19 Castro St, San Francisco'),
  c('cus_tz_8', 'biz_techzone', 'Ethan Kim', '+1 415 555 2008', 'ethan.kim@mail.com', '501 Folsom St, San Francisco'),

  c('cus_fm_1', 'biz_freshmart', 'Fatima Khan', '+92 300 555 1101', 'fatima.k@mail.pk', 'House 21, Block C, Gulberg III'),
  c('cus_fm_2', 'biz_freshmart', 'Ali Hassan', '+92 301 555 1102', 'ali.hassan@mail.pk', 'Street 4, DHA Phase 5', 3400),
  c('cus_fm_3', 'biz_freshmart', 'Zainab Ahmed', '+92 302 555 1103', 'zainab.a@mail.pk', 'Block G1, Johar Town'),
  c('cus_fm_4', 'biz_freshmart', 'Hamza Sheikh', '+92 303 555 1104', 'hamza.s@mail.pk', 'Model Town, Lahore'),
  c('cus_fm_5', 'biz_freshmart', 'Café Lahori (Wholesale)', '+92 42 555 1105', 'orders@cafelahori.pk', 'MM Alam Road, Gulberg', 18500),
  c('cus_fm_6', 'biz_freshmart', 'Maryam Javed', '+92 304 555 1106', 'maryam.j@mail.pk', 'Cantt, Lahore'),

  c('cus_hs_1', 'biz_homestyle', 'Patricia Moore', '+1 312 555 3001', 'p.moore@mail.com', '1500 N Clark St, Chicago'),
  c('cus_hs_2', 'biz_homestyle', 'Christopher Lee', '+1 312 555 3002', 'chris.lee@mail.com', '220 E Ohio St, Chicago', 699),
  c('cus_hs_3', 'biz_homestyle', 'Jennifer Garcia', '+1 312 555 3003', 'jen.garcia@mail.com', '845 W Madison St, Chicago'),
  c('cus_hs_4', 'biz_homestyle', 'Lakeview Property Mgmt', '+1 312 555 3004', 'ops@lakeviewpm.com', '3200 N Lake Shore Dr, Chicago', 4200),
  c('cus_hs_5', 'biz_homestyle', 'Daniel White', '+1 630 555 3005', 'd.white@mail.com', '18 Oak Brook Center, Oak Brook'),

  c('cus_um_1', 'biz_urbanmart', 'Harry Collins', '+44 7700 900201', 'harry.c@mail.co.uk', 'Kentish Town, London'),
  c('cus_um_2', 'biz_urbanmart', 'Amelia Brown', '+44 7700 900202', 'amelia.b@mail.co.uk', 'Islington, London'),
];

const s = (id, businessId, name, contactPerson, phone, email, address, taxNumber, balance = 0) => ({
  id, businessId, name, contactPerson, phone, email, address, taxNumber, balance, paymentTerms: 'Net 30',
  status: 'active', notes: '', createdAt: '2025-08-01T00:00:00Z',
});

export const suppliers = [
  s('sup_tz_1', 'biz_techzone', 'Ingram Micro Distribution', 'Sarah Bennett', '+1 800 456 8000', 'orders@ingram.example', 'Irvine, CA', 'US-33-0214567'),
  s('sup_tz_2', 'biz_techzone', 'TD SYNNEX', 'Mark Holloway', '+1 800 237 8931', 'sales@synnex.example', 'Fremont, CA', 'US-94-2703333'),
  s('sup_tz_3', 'biz_techzone', 'Pacific Accessories Wholesale', 'Jenny Liu', '+1 510 555 7712', 'jenny@pacacc.example', 'Oakland, CA', 'US-68-0412290'),
  s('sup_tz_4', 'biz_techzone', 'Apple Authorized Distributor', 'Chris Park', '+1 408 555 0190', 'b2b@appledist.example', 'Cupertino, CA', 'US-94-2404110'),

  s('sup_fm_1', 'biz_freshmart', 'Punjab Fresh Produce Co.', 'Rana Akram', '+92 300 777 1001', 'rana@pfp.example', 'Badami Bagh Mandi, Lahore', 'NTN-1122334-1'),
  s('sup_fm_2', 'biz_freshmart', 'Nestlé Pakistan Distribution', 'Kamran Ali', '+92 42 111 637 853', 'trade@nestle.example', 'Gulberg, Lahore', 'NTN-0812231-5'),
  s('sup_fm_3', 'biz_freshmart', 'Engro Foods (Olper\'s)', 'Saad Qureshi', '+92 21 111 211 211', 'orders@engro.example', 'Karachi', 'NTN-2234112-0'),
  s('sup_fm_4', 'biz_freshmart', 'Metro Wholesale Lahore', 'Nadia Rehman', '+92 42 111 638 761', 'b2b@metro.example', 'Thokar Niaz Baig, Lahore', 'NTN-3004421-7'),

  s('sup_hs_1', 'biz_homestyle', 'LG Electronics USA', 'Brian Cole', '+1 800 243 0000', 'dealer@lg.example', 'Englewood Cliffs, NJ', 'US-22-1234567'),
  s('sup_hs_2', 'biz_homestyle', 'Samsung Home Appliances', 'Diane Ross', '+1 800 726 7864', 'dealers@samsung.example', 'Ridgefield Park, NJ', 'US-13-3399555'),
  s('sup_hs_3', 'biz_homestyle', 'Midwest Appliance Supply', 'Gary Novak', '+1 312 555 8800', 'gary@mwas.example', 'Elk Grove Village, IL', 'US-36-2201188'),

  s('sup_um_1', 'biz_urbanmart', 'Booker Wholesale', 'Tom Hughes', '+44 1933 371000', 'trade@booker.example', 'Wellingborough, UK', 'GB-123 4567 89'),
];

const ec = (id, businessId, name) => ({ id, businessId, name, createdAt: '2025-07-01T00:00:00Z' });
const EXPENSE_NAMES = ['Rent', 'Utilities', 'Salaries', 'Marketing', 'Maintenance', 'Transport & Delivery', 'Office Supplies', 'Miscellaneous'];

export const expenseCategories = ['biz_techzone', 'biz_freshmart', 'biz_homestyle', 'biz_urbanmart'].flatMap((b) =>
  EXPENSE_NAMES.map((n, i) => ec(`exc_${b.slice(4)}_${i}`, b, n)),
);

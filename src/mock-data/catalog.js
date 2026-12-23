/** Catalog seed data: categories, subcategories, brands and products per business */
import { toEan13 } from '@/utils/barcode';

const cat = (id, businessId, name, description = '', parentId = null) => ({
  id, businessId, name, description, parentId, status: 'active', createdAt: '2025-07-01T00:00:00Z',
});
const brand = (id, businessId, name, description = '') => ({
  id, businessId, name, description, status: 'active', createdAt: '2025-07-01T00:00:00Z',
});

export const categories = [
  // TechZone
  cat('cat_tz_phone', 'biz_techzone', 'Smartphones', 'Mobile phones and smartphones'),
  cat('cat_tz_laptop', 'biz_techzone', 'Laptops', 'Notebooks and ultrabooks'),
  cat('cat_tz_tablet', 'biz_techzone', 'Tablets', 'Tablets and e-readers'),
  cat('cat_tz_audio', 'biz_techzone', 'Audio', 'Headphones, earbuds and speakers'),
  cat('cat_tz_wear', 'biz_techzone', 'Wearables', 'Smartwatches and fitness trackers'),
  cat('cat_tz_acc', 'biz_techzone', 'Accessories', 'Chargers, cables, cases and storage'),
  cat('sub_tz_charge', 'biz_techzone', 'Chargers & Cables', '', 'cat_tz_acc'),
  cat('sub_tz_case', 'biz_techzone', 'Cases & Protection', '', 'cat_tz_acc'),
  cat('sub_tz_storage', 'biz_techzone', 'Storage', '', 'cat_tz_acc'),
  cat('sub_tz_headph', 'biz_techzone', 'Headphones', '', 'cat_tz_audio'),
  cat('sub_tz_speaker', 'biz_techzone', 'Speakers', '', 'cat_tz_audio'),
  // FreshMart
  cat('cat_fm_produce', 'biz_freshmart', 'Fruits & Vegetables', 'Fresh produce sold by weight'),
  cat('cat_fm_dairy', 'biz_freshmart', 'Dairy & Eggs', 'Milk, yogurt, cheese and eggs'),
  cat('cat_fm_bakery', 'biz_freshmart', 'Bakery', 'Bread and baked goods'),
  cat('cat_fm_bev', 'biz_freshmart', 'Beverages', 'Soft drinks and water'),
  cat('cat_fm_grain', 'biz_freshmart', 'Rice & Grains', 'Rice, flour and pulses'),
  cat('cat_fm_snack', 'biz_freshmart', 'Snacks & Condiments', 'Chips, spices and sauces'),
  cat('cat_fm_house', 'biz_freshmart', 'Household', 'Cleaning and cooking essentials'),
  cat('sub_fm_fruit', 'biz_freshmart', 'Fruits', '', 'cat_fm_produce'),
  cat('sub_fm_veg', 'biz_freshmart', 'Vegetables', '', 'cat_fm_produce'),
  // HomeStyle
  cat('cat_hs_fridge', 'biz_homestyle', 'Refrigeration', 'Refrigerators and freezers'),
  cat('cat_hs_laundry', 'biz_homestyle', 'Laundry', 'Washing machines and dryers'),
  cat('cat_hs_ac', 'biz_homestyle', 'Air Conditioning', 'Split and window ACs'),
  cat('cat_hs_kitchen', 'biz_homestyle', 'Kitchen Appliances', 'Microwaves, dishwashers, small kitchen'),
  cat('cat_hs_tv', 'biz_homestyle', 'Televisions', 'LED, QLED and OLED TVs'),
  cat('cat_hs_small', 'biz_homestyle', 'Small Appliances', 'Irons, blenders and more'),
  // UrbanMart
  cat('cat_um_stat', 'biz_urbanmart', 'Stationery', 'Office and school supplies'),
  cat('cat_um_care', 'biz_urbanmart', 'Personal Care', 'Toiletries and grooming'),
  cat('cat_um_home', 'biz_urbanmart', 'Home & Kitchen', 'Household goods'),
  cat('cat_um_toys', 'biz_urbanmart', 'Toys & Games', 'Toys for all ages'),
];

export const brands = [
  brand('brd_apple', 'biz_techzone', 'Apple'), brand('brd_samsung', 'biz_techzone', 'Samsung'),
  brand('brd_sony', 'biz_techzone', 'Sony'), brand('brd_dell', 'biz_techzone', 'Dell'),
  brand('brd_lenovo', 'biz_techzone', 'Lenovo'), brand('brd_anker', 'biz_techzone', 'Anker'),
  brand('brd_jbl', 'biz_techzone', 'JBL'), brand('brd_xiaomi', 'biz_techzone', 'Xiaomi'),

  brand('brd_fm_nestle', 'biz_freshmart', 'Nestlé'), brand('brd_fm_olpers', 'biz_freshmart', "Olper's"),
  brand('brd_fm_shan', 'biz_freshmart', 'Shan'), brand('brd_fm_national', 'biz_freshmart', 'National'),
  brand('brd_fm_lays', 'biz_freshmart', "Lay's"), brand('brd_fm_coke', 'biz_freshmart', 'Coca-Cola'),
  brand('brd_fm_dawn', 'biz_freshmart', 'Dawn'), brand('brd_fm_surf', 'biz_freshmart', 'Surf Excel'),
  brand('brd_fm_farm', 'biz_freshmart', 'FreshMart Farms', 'Private label produce'),

  brand('brd_hs_lg', 'biz_homestyle', 'LG'), brand('brd_hs_samsung', 'biz_homestyle', 'Samsung'),
  brand('brd_hs_haier', 'biz_homestyle', 'Haier'), brand('brd_hs_philips', 'biz_homestyle', 'Philips'),
  brand('brd_hs_panasonic', 'biz_homestyle', 'Panasonic'), brand('brd_hs_whirl', 'biz_homestyle', 'Whirlpool'),
  brand('brd_hs_dawlance', 'biz_homestyle', 'Dawlance'),

  brand('brd_um_bic', 'biz_urbanmart', 'BIC'), brand('brd_um_dove', 'biz_urbanmart', 'Dove'),
  brand('brd_um_lego', 'biz_urbanmart', 'LEGO'), brand('brd_um_tefal', 'biz_urbanmart', 'Tefal'),
];

let barcodeSeq = 1000;
/**
 * Product factory.
 * baseStock: { branchId: qty } — current on-hand stock per branch
 */
const p = (id, businessId, name, sku, categoryId, subcategoryId, brandId, costPrice, sellingPrice, baseStock, opts = {}) => {
  barcodeSeq += 7;
  return {
    id, businessId, name, sku,
    barcode: opts.barcode || toEan13(`20${String(barcodeSeq).padStart(4, '0')}${sku.replace(/\D/g, '').padEnd(6, '0').slice(0, 6)}`),
    description: opts.description || '',
    categoryId, subcategoryId: subcategoryId || '', brandId,
    costPrice, sellingPrice,
    taxRate: opts.taxRate ?? null, // null => use business default rate
    unit: opts.unit || 'pcs',
    isWeighted: !!opts.isWeighted,
    minStock: opts.minStock ?? 5,
    stock: baseStock,
    images: [],
    status: opts.status || 'active',
    trackSerial: !!opts.trackSerial,
    trackImei: !!opts.trackImei,
    trackBatch: !!opts.trackBatch,
    shelfLifeDays: opts.shelfLifeDays || null,
    warrantyMonths: opts.warrantyMonths || 0,
    requiresInstallation: !!opts.requiresInstallation,
    requiresDelivery: !!opts.requiresDelivery,
    variations: opts.variations || [],
    createdAt: '2025-08-01T00:00:00Z',
    updatedAt: '2025-08-01T00:00:00Z',
  };
};

const v = (name, sku, priceAdjustment = 0) => ({ id: `var_${sku}`, name, sku, barcode: '', priceAdjustment });

const TZ = 'biz_techzone';
const s3 = (a, b, c) => ({ br_tz_dt: a, br_tz_mall: b, br_tz_air: c });
const FM = 'biz_freshmart';
const f3 = (a, b, c) => ({ br_fm_gul: a, br_fm_dha: b, br_fm_jt: c });
const HS = 'biz_homestyle';
const h2 = (a, b) => ({ br_hs_main: a, br_hs_oak: b });
const UM = 'biz_urbanmart';
const u1 = (a) => ({ br_um_cam: a });

export const products = [
  // ---------------- Electronics ----------------
  p('prd_tz_ip16', TZ, 'iPhone 16 Pro 256GB', 'TZ-IP16P-256', 'cat_tz_phone', '', 'brd_apple', 820, 999, s3(8, 5, 2), {
    trackSerial: true, trackImei: true, warrantyMonths: 12, minStock: 4,
    description: '6.3" Super Retina XDR, A18 Pro chip, titanium design.',
    variations: [v('Natural Titanium', 'TZ-IP16P-256-NT'), v('Black Titanium', 'TZ-IP16P-256-BT'), v('512GB upgrade', 'TZ-IP16P-512', 200)],
  }),
  p('prd_tz_s25', TZ, 'Samsung Galaxy S25 Ultra', 'TZ-S25U-512', 'cat_tz_phone', '', 'brd_samsung', 960, 1199, s3(6, 4, 1), {
    trackSerial: true, trackImei: true, warrantyMonths: 12, minStock: 3, description: '6.9" QHD+ AMOLED, S Pen, 200MP camera.',
  }),
  p('prd_tz_redmi', TZ, 'Xiaomi Redmi Note 14 Pro', 'TZ-RN14P-256', 'cat_tz_phone', '', 'brd_xiaomi', 190, 279, s3(12, 8, 3), {
    trackSerial: true, trackImei: true, warrantyMonths: 12, minStock: 5,
  }),
  p('prd_tz_mba', TZ, 'MacBook Air 13" M4', 'TZ-MBA13-M4', 'cat_tz_laptop', '', 'brd_apple', 880, 1099, s3(5, 3, 0), {
    trackSerial: true, warrantyMonths: 12, minStock: 2, description: '16GB unified memory, 512GB SSD.',
  }),
  p('prd_tz_xps', TZ, 'Dell XPS 14', 'TZ-XPS14-U7', 'cat_tz_laptop', '', 'brd_dell', 1180, 1499, s3(3, 1, 0), {
    trackSerial: true, warrantyMonths: 24, minStock: 2,
  }),
  p('prd_tz_tp', TZ, 'Lenovo ThinkPad E14 Gen 6', 'TZ-TPE14-G6', 'cat_tz_laptop', '', 'brd_lenovo', 640, 849, s3(4, 2, 0), {
    trackSerial: true, warrantyMonths: 12, minStock: 2,
  }),
  p('prd_tz_ipad', TZ, 'iPad Air 11" M3', 'TZ-IPA11-M3', 'cat_tz_tablet', '', 'brd_apple', 470, 599, s3(6, 4, 2), {
    trackSerial: true, warrantyMonths: 12, minStock: 3,
  }),
  p('prd_tz_xm6', TZ, 'Sony WH-1000XM6', 'TZ-WH1000XM6', 'cat_tz_audio', 'sub_tz_headph', 'brd_sony', 280, 399, s3(7, 5, 4), {
    trackSerial: true, warrantyMonths: 12, minStock: 3,
  }),
  p('prd_tz_app3', TZ, 'AirPods Pro 3', 'TZ-APP3', 'cat_tz_audio', 'sub_tz_headph', 'brd_apple', 180, 249, s3(14, 9, 10), {
    trackSerial: true, warrantyMonths: 12, minStock: 6,
  }),
  p('prd_tz_flip', TZ, 'JBL Flip 7 Speaker', 'TZ-JBLF7', 'cat_tz_audio', 'sub_tz_speaker', 'brd_jbl', 95, 149, s3(10, 6, 2), { minStock: 4 }),
  p('prd_tz_watch', TZ, 'Galaxy Watch 8 44mm', 'TZ-GW8-44', 'cat_tz_wear', '', 'brd_samsung', 240, 329, s3(4, 3, 1), {
    trackSerial: true, warrantyMonths: 12, minStock: 3,
  }),
  p('prd_tz_gan', TZ, 'Anker 65W GaN Charger', 'TZ-ANK65W', 'cat_tz_acc', 'sub_tz_charge', 'brd_anker', 22, 45, s3(40, 25, 30), { minStock: 15 }),
  p('prd_tz_cable', TZ, 'USB-C to USB-C Cable 2m', 'TZ-USBC2M', 'cat_tz_acc', 'sub_tz_charge', 'brd_anker', 5, 15, s3(80, 45, 60), { minStock: 25 }),
  p('prd_tz_case', TZ, 'iPhone 16 Pro Silicone Case', 'TZ-IP16CASE', 'cat_tz_acc', 'sub_tz_case', 'brd_apple', 12, 39, s3(3, 2, 4), {
    minStock: 10, variations: [v('Black', 'TZ-IP16CASE-BK'), v('Denim', 'TZ-IP16CASE-DN'), v('Lake Green', 'TZ-IP16CASE-LG')],
  }),
  p('prd_tz_t7', TZ, 'Samsung T7 Portable SSD 1TB', 'TZ-T7-1TB', 'cat_tz_acc', 'sub_tz_storage', 'brd_samsung', 80, 119, s3(2, 1, 0), { minStock: 5 }),

  // ---------------- Grocery ----------------
  p('prd_fm_banana', FM, 'Bananas', 'FM-BAN-KG', 'cat_fm_produce', 'sub_fm_fruit', 'brd_fm_farm', 130, 180, f3(60, 40, 35), {
    unit: 'kg', isWeighted: true, trackBatch: true, shelfLifeDays: 6, minStock: 20,
  }),
  p('prd_fm_tomato', FM, 'Tomatoes', 'FM-TOM-KG', 'cat_fm_produce', 'sub_fm_veg', 'brd_fm_farm', 110, 160, f3(45, 30, 8), {
    unit: 'kg', isWeighted: true, trackBatch: true, shelfLifeDays: 7, minStock: 15,
  }),
  p('prd_fm_rice', FM, 'Basmati Rice (Super Kernel)', 'FM-RICE-KG', 'cat_fm_grain', '', 'brd_fm_farm', 340, 420, f3(250, 180, 150), {
    unit: 'kg', isWeighted: true, trackBatch: true, shelfLifeDays: 365, minStock: 50,
  }),
  p('prd_fm_milk', FM, "Olper's Full Cream Milk 1L", 'FM-OLP-1L', 'cat_fm_dairy', '', 'brd_fm_olpers', 250, 290, f3(120, 90, 70), {
    trackBatch: true, shelfLifeDays: 90, minStock: 40,
  }),
  p('prd_fm_yogurt', FM, 'Nestlé Plain Yogurt 400g', 'FM-NES-YOG', 'cat_fm_dairy', '', 'brd_fm_nestle', 125, 160, f3(50, 35, 6), {
    trackBatch: true, shelfLifeDays: 14, minStock: 20,
  }),
  p('prd_fm_eggs', FM, 'Farm Fresh Eggs (Dozen)', 'FM-EGG-12', 'cat_fm_dairy', '', 'brd_fm_farm', 320, 380, f3(70, 45, 40), {
    trackBatch: true, shelfLifeDays: 21, minStock: 25,
  }),
  p('prd_fm_cheese', FM, 'Cheddar Cheese Block 200g', 'FM-CHD-200', 'cat_fm_dairy', '', 'brd_fm_nestle', 690, 850, f3(9, 6, 4), {
    trackBatch: true, shelfLifeDays: 60, minStock: 12,
  }),
  p('prd_fm_bread', FM, 'Dawn Large Bread', 'FM-DAWN-LG', 'cat_fm_bakery', '', 'brd_fm_dawn', 170, 210, f3(40, 30, 25), {
    trackBatch: true, shelfLifeDays: 5, minStock: 15,
  }),
  p('prd_fm_coke', FM, 'Coca-Cola 1.5L', 'FM-COKE-15', 'cat_fm_bev', '', 'brd_fm_coke', 140, 180, f3(150, 110, 90), {
    trackBatch: true, shelfLifeDays: 180, minStock: 40,
  }),
  p('prd_fm_water', FM, 'Nestlé Pure Life 1.5L', 'FM-NPL-15', 'cat_fm_bev', '', 'brd_fm_nestle', 65, 90, f3(200, 140, 120), { minStock: 50 }),
  p('prd_fm_lays', FM, "Lay's Masala 60g", 'FM-LAYS-60', 'cat_fm_snack', '', 'brd_fm_lays', 52, 70, f3(180, 120, 100), {
    trackBatch: true, shelfLifeDays: 120, minStock: 50,
  }),
  p('prd_fm_shan', FM, 'Shan Biryani Masala 50g', 'FM-SHAN-BIR', 'cat_fm_snack', '', 'brd_fm_shan', 105, 140, f3(90, 60, 55), { minStock: 30 }),
  p('prd_fm_ketchup', FM, 'National Tomato Ketchup 800g', 'FM-NAT-KET', 'cat_fm_snack', '', 'brd_fm_national', 340, 420, f3(35, 25, 20), { minStock: 12 }),
  p('prd_fm_surf', FM, 'Surf Excel Detergent 1kg', 'FM-SURF-1K', 'cat_fm_house', '', 'brd_fm_surf', 540, 650, f3(45, 30, 25), { minStock: 15 }),
  p('prd_fm_oil', FM, 'Sunflower Cooking Oil 5L', 'FM-OIL-5L', 'cat_fm_house', '', 'brd_fm_farm', 2500, 2850, f3(30, 20, 3), { minStock: 10 }),

  // ---------------- Appliances ----------------
  p('prd_hs_fridge', HS, 'LG InstaView Refrigerator 635L', 'HS-LG-RF635', 'cat_hs_fridge', '', 'brd_hs_lg', 1690, 2199, h2(4, 10), {
    trackSerial: true, warrantyMonths: 24, requiresInstallation: true, requiresDelivery: true, minStock: 3,
  }),
  p('prd_hs_freezer', HS, 'Haier Chest Freezer 300L', 'HS-HR-CF300', 'cat_hs_fridge', '', 'brd_hs_haier', 370, 499, h2(3, 6), {
    trackSerial: true, warrantyMonths: 24, requiresDelivery: true, minStock: 2,
  }),
  p('prd_hs_washer', HS, 'Samsung EcoBubble Front Load 9kg', 'HS-SS-WF9', 'cat_hs_laundry', '', 'brd_hs_samsung', 560, 749, h2(5, 12), {
    trackSerial: true, warrantyMonths: 24, requiresInstallation: true, requiresDelivery: true, minStock: 3,
  }),
  p('prd_hs_ac', HS, 'Haier 1.5 Ton Inverter Split AC', 'HS-HR-AC15', 'cat_hs_ac', '', 'brd_hs_haier', 480, 649, h2(6, 15), {
    trackSerial: true, warrantyMonths: 36, requiresInstallation: true, requiresDelivery: true, minStock: 4,
  }),
  p('prd_hs_micro', HS, 'Panasonic Microwave Oven 30L', 'HS-PN-MW30', 'cat_hs_kitchen', '', 'brd_hs_panasonic', 130, 189, h2(8, 14), {
    trackSerial: true, warrantyMonths: 12, minStock: 4,
  }),
  p('prd_hs_dish', HS, 'Whirlpool Dishwasher 14 Place', 'HS-WP-DW14', 'cat_hs_kitchen', '', 'brd_hs_whirl', 520, 699, h2(1, 2), {
    trackSerial: true, warrantyMonths: 24, requiresInstallation: true, requiresDelivery: true, minStock: 2,
  }),
  p('prd_hs_fryer', HS, 'Philips Airfryer XXL', 'HS-PH-AFXXL', 'cat_hs_kitchen', '', 'brd_hs_philips', 105, 159, h2(12, 20), {
    trackSerial: true, warrantyMonths: 24, minStock: 5,
  }),
  p('prd_hs_tv55', HS, 'Samsung 55" Crystal UHD 4K TV', 'HS-SS-TV55', 'cat_hs_tv', '', 'brd_hs_samsung', 440, 599, h2(6, 10), {
    trackSerial: true, warrantyMonths: 12, requiresInstallation: true, requiresDelivery: true, minStock: 3,
  }),
  p('prd_hs_oled', HS, 'LG 65" OLED evo C5', 'HS-LG-OLED65', 'cat_hs_tv', '', 'brd_hs_lg', 1400, 1799, h2(2, 3), {
    trackSerial: true, warrantyMonths: 24, requiresInstallation: true, requiresDelivery: true, minStock: 2,
  }),
  p('prd_hs_iron', HS, 'Panasonic Steam Iron', 'HS-PN-IRON', 'cat_hs_small', '', 'brd_hs_panasonic', 22, 39, h2(25, 40), { minStock: 10 }),
  p('prd_hs_blender', HS, 'Philips Blender 700W', 'HS-PH-BL700', 'cat_hs_small', '', 'brd_hs_philips', 48, 79, h2(4, 6), { minStock: 8 }),

  // ---------------- General retail ----------------
  p('prd_um_pens', UM, 'BIC Cristal Pens (10 pack)', 'UM-BIC-10', 'cat_um_stat', '', 'brd_um_bic', 1.8, 3.99, u1(60), { unit: 'pack', minStock: 20 }),
  p('prd_um_notebook', UM, 'A4 Ruled Notebook', 'UM-NB-A4', 'cat_um_stat', '', 'brd_um_bic', 1.1, 2.49, u1(85), { minStock: 25 }),
  p('prd_um_dove', UM, 'Dove Body Wash 450ml', 'UM-DOVE-450', 'cat_um_care', '', 'brd_um_dove', 2.4, 4.5, u1(40), { minStock: 15 }),
  p('prd_um_pan', UM, 'Tefal Non-Stick Frying Pan 28cm', 'UM-TF-PAN28', 'cat_um_home', '', 'brd_um_tefal', 14, 27.99, u1(12), { minStock: 5 }),
  p('prd_um_lego', UM, 'LEGO Classic Creative Box', 'UM-LEGO-CL', 'cat_um_toys', '', 'brd_um_lego', 18, 34.99, u1(4), { minStock: 6 }),
  p('prd_um_mug', UM, 'Ceramic Coffee Mug', 'UM-MUG-CER', 'cat_um_home', '', 'brd_um_tefal', 1.5, 5.99, u1(48), { minStock: 12 }),
];

/**
 * Deterministic generators that derive transactional mock data
 * (sales, purchases, batches, serial numbers, movements, expenses, settings)
 * from the static seed data. Dates are relative to "now" so dashboards
 * always look current.
 */
import { addDays, subDays, setHours, setMinutes } from 'date-fns';
import { seededRandom, round2 } from '@/utils/helpers';

const iso = (d) => d.toISOString();

export function defaultSettings(business) {
  const prefix = business.name.replace(/[^A-Z]/g, '').slice(0, 3) || 'INV';
  return {
    id: business.id,
    businessId: business.id,
    store: { allowNegativeStock: false, requireCustomer: false, defaultPaymentMethod: 'cash', lowStockThresholdDays: 7, quickCashAmounts: [10, 20, 50, 100] },
    tax: { taxName: business.taxName || 'Tax', defaultRate: business.taxRate ?? 0, pricesIncludeTax: false },
    invoice: { prefix: `${prefix}-`, nextNumber: 1001, footer: 'Thank you for your business!', terms: 'Goods once sold can be returned within 14 days with original receipt.', showDueDate: false },
    receipt: { header: business.name, footer: 'Thank you for shopping with us!', showLogo: true, showTaxBreakdown: true, showCashier: true, showBarcode: true, paperWidth: '80mm' },
    barcode: { format: 'CODE128', width: 2, height: 60, displayValue: true, fontSize: 14, labelWidthMm: 50, labelHeightMm: 30, showName: true, showPrice: true, columns: 3 },
    notifications: { lowStock: true, expiryAlerts: true, expiryWarningDays: 7, dailySummary: false, emailNotifications: true, newSaleSound: false },
  };
}

const serialFor = (product, n) => {
  const base = product.sku.replace(/[^A-Z0-9]/g, '').slice(-6);
  return `${base}${String(n).padStart(6, '0')}`;
};
const imeiFor = (rand) => {
  let s = '35';
  while (s.length < 15) s += Math.floor(rand() * 10);
  return s;
};

export function generateTransactions({ businesses, branches, products, customers, suppliers, users, expenseCategories }) {
  const rand = seededRandom(20261203);
  const pick = (arr) => arr[Math.floor(rand() * arr.length)];
  const now = new Date();

  const batches = [];
  const serials = [];
  const movements = [];
  const sales = [];
  const purchases = [];
  const expenses = [];
  const returns = [];
  const settings = [];
  const transfers = [];

  let serialCounter = 1;
  let mvCounter = 1;
  const mv = (data) => movements.push({ id: `mv_${mvCounter++}`, ...data });

  for (const biz of businesses) {
    const bizSettings = defaultSettings(biz);
    settings.push(bizSettings);
    const bizProducts = products.filter((p) => p.businessId === biz.id);
    if (!bizProducts.length) continue;
    const bizBranches = branches.filter((b) => b.businessId === biz.id && b.status === 'active');
    const bizCustomers = customers.filter((c) => c.businessId === biz.id);
    const bizSuppliers = suppliers.filter((s) => s.businessId === biz.id);
    const cashiers = users.filter((u) => u.businessId === biz.id && u.role !== 'accountant');
    const owner = users.find((u) => u.businessId === biz.id && u.role === 'business_owner');

    // ---- Opening stock: batches & serials matching current stock -------
    for (const prd of bizProducts) {
      for (const [branchId, qty] of Object.entries(prd.stock)) {
        if (prd.trackBatch && qty > 0) {
          // split stock into 2-3 batches with staggered expiry (FEFO demo)
          const parts = qty >= 10 ? 3 : qty >= 4 ? 2 : 1;
          let remaining = qty;
          for (let i = 0; i < parts; i++) {
            const bq = i === parts - 1 ? remaining : prd.isWeighted ? round2(qty / parts) : Math.floor(qty / parts);
            remaining = round2(remaining - bq);
            const life = prd.shelfLifeDays || 30;
            const received = subDays(now, Math.floor(life * (0.6 - i * 0.25)) + 1);
            // first batch of short-life items expires very soon; one yogurt batch already expired
            let expiry = addDays(received, life);
            if (prd.id === 'prd_fm_yogurt' && i === 0 && branchId === 'br_fm_gul') expiry = subDays(now, 1);
            batches.push({
              id: `bat_${prd.id}_${branchId}_${i}`,
              businessId: biz.id, productId: prd.id, branchId,
              batchNo: `B${received.getFullYear().toString().slice(2)}${String(received.getMonth() + 1).padStart(2, '0')}-${String(100 + i + serialCounter++ % 800)}`,
              manufactureDate: iso(subDays(received, 2)),
              expiryDate: iso(expiry),
              receivedAt: iso(received),
              qty: bq, initialQty: bq, costPrice: prd.costPrice,
            });
          }
        }
        if (prd.trackSerial) {
          for (let i = 0; i < qty; i++) {
            const n = serialCounter++;
            serials.push({
              id: `ser_${n}`, businessId: biz.id, productId: prd.id, branchId,
              serial: serialFor(prd, n), imei: prd.trackImei ? imeiFor(rand) : '',
              status: 'in_stock', warrantyMonths: prd.warrantyMonths,
              receivedAt: iso(subDays(now, 20 + Math.floor(rand() * 40))),
              saleId: null, soldAt: null, warrantyExpiry: null, customerId: null,
            });
          }
        }
        mv({ businessId: biz.id, productId: prd.id, branchId, type: 'opening', qty, reference: 'OPENING', note: 'Opening stock', userName: owner?.name || 'System', createdAt: iso(subDays(now, 62)) });
      }
    }

    // ---- Historical sales (last 60 days) -----------------------------
    let invoiceNo = 1001 - 1;
    const days = 60;
    const scale = biz.type === 'appliances' ? [1, 3] : biz.type === 'grocery' ? [5, 9] : biz.type === 'general' ? [2, 4] : [3, 6];
    const saleSeq = [];
    for (let d = days; d >= 0; d--) {
      const count = scale[0] + Math.floor(rand() * (scale[1] - scale[0] + 1));
      for (let k = 0; k < count; k++) saleSeq.push(d);
    }
    for (const d of saleSeq) {
      const branch = pick(bizBranches);
      const date = setMinutes(setHours(subDays(now, d), 9 + Math.floor(rand() * 12)), Math.floor(rand() * 60));
      if (date > now) continue;
      const nItems = 1 + Math.floor(rand() * (biz.type === 'grocery' ? 5 : 3));
      const chosen = [...new Set(Array.from({ length: nItems }, () => pick(bizProducts)))];
      const items = chosen.map((prd) => {
        const qty = prd.isWeighted ? round2(0.5 + rand() * 3) : prd.trackSerial ? 1 : 1 + Math.floor(rand() * (biz.type === 'grocery' ? 4 : 2));
        const taxRate = prd.taxRate ?? biz.taxRate;
        const item = {
          productId: prd.id, name: prd.name, sku: prd.sku, unit: prd.unit, qty,
          price: prd.sellingPrice, costPrice: prd.costPrice, taxRate, discount: 0,
          serials: [], batchAllocations: [], returnedQty: 0, variation: '',
        };
        if (prd.trackSerial) {
          const n = serialCounter++;
          const s = {
            id: `ser_${n}`, businessId: biz.id, productId: prd.id, branchId: branch.id,
            serial: serialFor(prd, n), imei: prd.trackImei ? imeiFor(rand) : '', status: 'sold',
            warrantyMonths: prd.warrantyMonths, receivedAt: iso(subDays(date, 15)),
            soldAt: iso(date), warrantyExpiry: iso(addDays(date, prd.warrantyMonths * 30)), saleId: null, customerId: null,
          };
          serials.push(s);
          item.serials = [{ id: s.id, serial: s.serial, imei: s.imei }];
        }
        return item;
      });
      const subtotal = round2(items.reduce((a, i) => a + i.price * i.qty, 0));
      const discountTotal = rand() < 0.15 ? round2(subtotal * 0.05) : 0;
      const ratio = subtotal ? (subtotal - discountTotal) / subtotal : 1;
      const taxTotal = round2(items.reduce((a, i) => a + i.price * i.qty * ratio * (i.taxRate / 100), 0));
      const total = round2(subtotal - discountTotal + taxTotal);
      const customer = rand() < 0.55 ? pick(bizCustomers) : null;
      const r = rand();
      const method = r < 0.45 ? 'cash' : r < 0.85 ? 'card' : r < 0.95 ? 'bank' : 'split';
      const payments = method === 'split'
        ? [{ method: 'cash', amount: round2(total / 2) }, { method: 'card', amount: round2(total - round2(total / 2)) }]
        : [{ method, amount: total }];
      const cashier = pick(cashiers);
      invoiceNo += 1;
      const id = `sal_${biz.id.slice(4)}_${invoiceNo}`;
      const needsDelivery = biz.type === 'appliances' && chosen.some((p) => p.requiresDelivery);
      const needsInstall = biz.type === 'appliances' && chosen.some((p) => p.requiresInstallation);
      const age = d;
      const sale = {
        id, businessId: biz.id, branchId: branch.id,
        invoiceNo: `${bizSettings.invoice.prefix}${invoiceNo}`,
        customerId: customer?.id || null, customerName: customer?.name || 'Walk-in Customer',
        cashierId: cashier?.id, cashierName: cashier?.name,
        items, subtotal, discountTotal, discountType: 'percent', discountValue: discountTotal ? 5 : 0,
        taxTotal, total, payments, paymentMethod: method, amountPaid: total, change: 0,
        paymentStatus: 'paid', status: 'completed', note: '', createdAt: iso(date),
        delivery: needsDelivery ? { status: age > 5 ? 'delivered' : age > 2 ? 'out_for_delivery' : 'scheduled', address: customer?.address || '', scheduledAt: iso(addDays(date, 2)) } : null,
        installation: needsInstall ? { status: age > 6 ? 'completed' : age > 1 ? 'scheduled' : 'pending', technician: age > 1 ? pick(['Ray Lopez', 'Ken Adams', 'Sam Ortiz']) : '', scheduledAt: iso(addDays(date, 3)), notes: '' } : null,
      };
      items.forEach((it) => it.serials.forEach((s) => {
        const ser = serials.find((x) => x.id === s.id);
        ser.saleId = id;
        ser.customerId = sale.customerId;
      }));
      sales.push(sale);
      items.forEach((it) => mv({ businessId: biz.id, productId: it.productId, branchId: branch.id, type: 'sale', qty: -it.qty, reference: sale.invoiceNo, note: '', userName: cashier?.name, createdAt: iso(date) }));
    }
    bizSettings.invoice.nextNumber = invoiceNo + 1;

    // a couple of returns
    const returnable = sales.filter((s) => s.businessId === biz.id && !s.items.some((i) => i.serials.length)).slice(-40, -30).slice(0, 2);
    returnable.forEach((sale, idx) => {
      const it = sale.items[0];
      const qty = ['kg', 'g', 'l'].includes(it.unit) ? it.qty : 1;
      it.returnedQty = qty;
      const amount = round2(it.price * qty * (1 + it.taxRate / 100));
      sale.status = 'partially_returned';
      sale.paymentStatus = 'partially_refunded';
      const created = addDays(new Date(sale.createdAt), 1);
      returns.push({
        id: `ret_${biz.id.slice(4)}_${idx + 1}`, businessId: biz.id, branchId: sale.branchId, saleId: sale.id,
        invoiceNo: sale.invoiceNo, returnNo: `RET-${1001 + idx}`, customerName: sale.customerName,
        items: [{ productId: it.productId, name: it.name, qty, amount, serials: [] }],
        refundAmount: amount, refundMethod: 'cash', reason: idx ? 'Customer changed mind' : 'Damaged packaging', restock: true,
        processedBy: owner?.name, createdAt: iso(created),
      });
      mv({ businessId: biz.id, productId: it.productId, branchId: sale.branchId, type: 'return', qty, reference: `RET-${1001 + idx}`, note: 'Customer return', userName: owner?.name, createdAt: iso(created) });
    });

    // ---- Purchases --------------------------------------------------
    const statuses = ['received', 'received', 'received', 'received', 'partial', 'ordered', 'ordered', 'draft'];
    statuses.forEach((status, i) => {
      const date = subDays(now, 55 - i * 7);
      const supplier = bizSuppliers[i % bizSuppliers.length];
      const branch = bizBranches[i % bizBranches.length];
      const chosen = [...new Set(Array.from({ length: 2 + Math.floor(rand() * 3) }, () => pick(bizProducts)))];
      const items = chosen.map((prd) => {
        const qty = prd.isWeighted ? 50 + Math.floor(rand() * 100) : prd.trackSerial ? 2 + Math.floor(rand() * 4) : 10 + Math.floor(rand() * 40);
        const receivedQty = status === 'received' ? qty : status === 'partial' ? Math.floor(qty / 2) : 0;
        return { productId: prd.id, name: prd.name, sku: prd.sku, unit: prd.unit, qty, cost: prd.costPrice, receivedQty };
      });
      const subtotal = round2(items.reduce((a, it) => a + it.qty * it.cost, 0));
      const tax = round2(subtotal * (biz.taxRate / 100));
      const shipping = biz.type === 'appliances' ? 150 : biz.type === 'grocery' ? 2500 : 40;
      const total = round2(subtotal + tax + shipping);
      const paidAmount = status === 'received' ? (i % 3 === 0 ? round2(total * 0.6) : total) : status === 'partial' ? round2(total * 0.5) : 0;
      const poNumber = `PO-${biz.id.slice(4, 6).toUpperCase()}${2001 + i}`;
      purchases.push({
        id: `pur_${biz.id.slice(4)}_${i + 1}`, businessId: biz.id, branchId: branch.id, poNumber,
        supplierId: supplier.id, supplierName: supplier.name, items, subtotal, tax, shipping, total, paidAmount,
        paymentStatus: paidAmount >= total ? 'paid' : paidAmount > 0 ? 'partial' : 'unpaid',
        status, expectedDate: iso(addDays(date, 7)), createdAt: iso(date),
        receivedAt: status === 'received' ? iso(addDays(date, 5)) : null, note: '', createdBy: owner?.name,
      });
      if (status === 'received' || status === 'partial') {
        items.forEach((it) => it.receivedQty && mv({ businessId: biz.id, productId: it.productId, branchId: branch.id, type: 'purchase', qty: it.receivedQty, reference: poNumber, note: supplier.name, userName: owner?.name, createdAt: iso(addDays(date, 5)) }));
      }
    });

    // ---- A sample stock transfer -----------------------------------
    if (bizBranches.length > 1) {
      const prd = bizProducts.find((p) => !p.trackSerial && !p.trackBatch) || bizProducts[0];
      const date = subDays(now, 9);
      transfers.push({
        id: `trf_${biz.id.slice(4)}_1`, businessId: biz.id, reference: `TRF-${biz.id.slice(4, 6).toUpperCase()}1001`,
        fromBranchId: bizBranches[0].id, toBranchId: bizBranches[1].id,
        items: [{ productId: prd.id, name: prd.name, qty: 5, serialIds: [] }], status: 'completed', note: 'Rebalancing stock', createdBy: owner?.name, createdAt: iso(date),
      });
      mv({ businessId: biz.id, productId: prd.id, branchId: bizBranches[0].id, type: 'transfer_out', qty: -5, reference: `TRF-${biz.id.slice(4, 6).toUpperCase()}1001`, note: `To ${bizBranches[1].name}`, userName: owner?.name, createdAt: iso(date) });
      mv({ businessId: biz.id, productId: prd.id, branchId: bizBranches[1].id, type: 'transfer_in', qty: 5, reference: `TRF-${biz.id.slice(4, 6).toUpperCase()}1001`, note: `From ${bizBranches[0].name}`, userName: owner?.name, createdAt: iso(date) });
    }

    // ---- Expenses (3 months) --------------------------------------
    const cats = expenseCategories.filter((e) => e.businessId === biz.id);
    const byName = (n) => cats.find((c) => c.name === n)?.id;
    const mult = biz.currency === 'PKR' ? 280 : biz.currency === 'GBP' ? 0.8 : 1;
    let ex = 1;
    for (let m = 2; m >= 0; m--) {
      for (const branch of bizBranches) {
        const base = subDays(now, m * 30 + 25);
        const add = (catName, title, amount, offset) => {
          const date = addDays(base, offset);
          if (date > now) return;
          expenses.push({
            id: `exp_${biz.id.slice(4)}_${ex++}`, businessId: biz.id, branchId: branch.id, categoryId: byName(catName),
            title, amount: round2(amount * mult), date: iso(date), paymentMethod: pick(['bank', 'cash', 'card']), reference: `EXP-${1000 + ex}`, note: '', createdAt: iso(date),
          });
        };
        add('Rent', `${branch.name} monthly rent`, branch.isMain ? 6500 : 3800, 0);
        add('Utilities', 'Electricity & water', 420 + rand() * 300, 3);
        add('Salaries', 'Staff payroll', branch.isMain ? 14000 : 8500, 24);
        if (rand() < 0.7) add('Marketing', pick(['Social media ads', 'Flyer printing', 'Google Ads', 'Local radio spot']), 200 + rand() * 600, 10);
        if (rand() < 0.5) add('Maintenance', pick(['AC servicing', 'POS hardware repair', 'Shelf repair']), 80 + rand() * 300, 14);
        if (rand() < 0.6) add('Office Supplies', 'Receipt rolls & stationery', 40 + rand() * 90, 7);
        if (biz.type !== 'general') add('Transport & Delivery', 'Delivery fuel & logistics', 150 + rand() * 400, 18);
      }
    }
  }

  // customer total spent
  for (const c of customers) {
    c.totalSpent = round2(sales.filter((s) => s.customerId === c.id).reduce((a, s) => a + s.total, 0));
  }

  return { batches, serials, movements, sales, purchases, expenses, returns, settings, transfers };
}

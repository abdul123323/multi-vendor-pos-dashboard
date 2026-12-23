import { differenceInCalendarDays, parseISO } from 'date-fns';
import { API_CONFIG } from '@/api/config';
import { realNotificationService } from './realApi';
import { db, delay } from './mock/mockDb';
import { getSession } from './session';

/** Derives operational notifications (low stock, expiry, unpaid POs) from mock data */
const mock = {
  async list() {
    await delay(150);
    const { user } = getSession();
    if (!user?.businessId) {
      const inactive = db.where('businesses', (b) => b.status === 'inactive');
      const trials = db.where('businesses', (b) => b.subscriptionStatus === 'trial');
      return [
        ...inactive.map((b) => ({ id: `inactive_${b.id}`, type: 'warning', title: 'Inactive business', message: `${b.name} is deactivated`, link: `/admin/businesses/${b.id}`, createdAt: b.createdAt })),
        ...trials.map((b) => ({ id: `trial_${b.id}`, type: 'info', title: 'Trial ending', message: `${b.name} trial renews ${b.renewsAt?.slice(0, 10)}`, link: `/admin/businesses/${b.id}`, createdAt: b.createdAt })),
      ];
    }
    const bid = user.businessId;
    const settings = db.find('settings', bid);
    const warnDays = settings?.notifications?.expiryWarningDays ?? 7;
    const products = db.where('products', (p) => p.businessId === bid && p.status === 'active');
    const out = [];
    if (settings?.notifications?.lowStock !== false) {
      products.forEach((p) => {
        const qty = Object.values(p.stock || {}).reduce((a, q) => a + Number(q || 0), 0);
        if (qty <= p.minStock) {
          out.push({ id: `low_${p.id}_${qty}`, type: qty <= 0 ? 'danger' : 'warning', title: qty <= 0 ? 'Out of stock' : 'Low stock', message: `${p.name} — ${qty} ${p.unit} left (min ${p.minStock})`, link: `/app/products/${p.id}`, createdAt: p.updatedAt });
        }
      });
    }
    if (settings?.notifications?.expiryAlerts !== false) {
      db.where('batches', (b) => b.businessId === bid && b.qty > 0 && b.expiryDate).forEach((b) => {
        const days = differenceInCalendarDays(parseISO(b.expiryDate), new Date());
        if (days <= warnDays) {
          const p = products.find((x) => x.id === b.productId);
          out.push({ id: `exp_${b.id}`, type: days < 0 ? 'danger' : 'warning', title: days < 0 ? 'Batch expired' : 'Expiring soon', message: `${p?.name || 'Product'} batch ${b.batchNo} ${days < 0 ? `expired ${-days}d ago` : `expires in ${days}d`}`, link: '/app/inventory?tab=batches', createdAt: b.expiryDate });
        }
      });
    }
    db.where('purchases', (p) => p.businessId === bid && p.status === 'ordered').forEach((p) => {
      out.push({ id: `po_${p.id}`, type: 'info', title: 'Purchase awaiting receipt', message: `${p.poNumber} from ${p.supplierName}`, link: `/app/purchases/${p.id}`, createdAt: p.createdAt });
    });
    return out.slice(0, 50);
  },
};

export const notificationService = API_CONFIG.useMock ? mock : realNotificationService;
